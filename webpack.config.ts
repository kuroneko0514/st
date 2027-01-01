import { FSWatcher, watch } from 'chokidar';
import HtmlInlineScriptWebpackPlugin from 'html-inline-script-webpack-plugin';
import HtmlWebpackPlugin from 'html-webpack-plugin';
import _ from 'lodash';
import MiniCssExtractPlugin from 'mini-css-extract-plugin';
import { ChildProcess, exec, spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import RemarkHTML from 'remark-html';
import { Server } from 'socket.io';
import TerserPlugin from 'terser-webpack-plugin';
import TsconfigPathsPlugin from 'tsconfig-paths-webpack-plugin';
import unpluginAutoImport from 'unplugin-auto-import/webpack';
import { VueUseComponentsResolver, VueUseDirectiveResolver } from 'unplugin-vue-components/resolvers';
import unpluginVueComponents from 'unplugin-vue-components/webpack';
import { VueLoaderPlugin } from 'vue-loader';
import webpack from 'webpack';
import WebpackObfuscator from 'webpack-obfuscator';
import { RESOURCE_VERSION } from './ygo/src/extension/config.ts';
const require = createRequire(import.meta.url);
const HTMLInlineCSSWebpackPlugin = require('html-inline-css-webpack-plugin').default;

interface Config {
  port: number;
  entries: Entry[];
}
interface Entry {
  script: string;
  html?: string;
}

function parse_entry(script_file: string) {
  const html = path.join(path.dirname(script_file), 'index.html');
  if (fs.existsSync(html)) {
    return { script: script_file, html };
  }
  return { script: script_file };
}

function common_path(lhs: string, rhs: string) {
  const lhs_parts = lhs.split(path.sep);
  const rhs_parts = rhs.split(path.sep);
  for (let i = 0; i < Math.min(lhs_parts.length, rhs_parts.length); i++) {
    if (lhs_parts[i] !== rhs_parts[i]) {
      return lhs_parts.slice(0, i).join(path.sep);
    }
  }
  return lhs_parts.join(path.sep);
}

function glob_script_files() {
  const results: string[] = [];

  fs.globSync(`{示例,src,ygo,ygo/src}/**/index.{ts,tsx,js,jsx}`)
    .filter(
      file => process.env.CI !== 'true' || !fs.readFileSync(path.join(import.meta.dirname, file)).includes('@no-ci'),
    )
    .forEach(file => {
      const file_dirname = path.dirname(file);
      for (const [index, result] of results.entries()) {
        const result_dirname = path.dirname(result);
        const common = common_path(result_dirname, file_dirname);
        if (common === result_dirname) {
          return;
        }
        if (common === file_dirname) {
          results.splice(index, 1, file);
          return;
        }
      }
      results.push(file);
    });

  return results;
}

const config: Config = {
  port: 6621,
  get entries() { return glob_script_files().map(parse_entry); },
};

let io: Server;
function watch_tavern_helper(compiler: webpack.Compiler) {
  if (compiler.options.watch) {
    if (!io) {
      const port = config.port ?? 6621;
      io = new Server(port, { cors: { origin: '*' } });
      console.info(`\x1b[36m[tavern_helper]\x1b[0m 已启动酒馆监听服务`);
      io.on('connect', socket => {
        console.info(`\x1b[36m[tavern_helper]\x1b[0m 成功连接到酒馆网页 '${socket.id}', 初始化推送...`);
        io.emit('iframe_updated');
        socket.on('disconnect', reason => {
          console.info(`\x1b[36m[tavern_helper]\x1b[0m 与酒馆网页 '${socket.id}' 断开连接: ${reason}`);
        });
      });
    }

    compiler.hooks.done.tap('watch_tavern_helper', () => {
      console.info('\n\x1b[36m[tavern_helper]\x1b[0m 检测到完成编译, 推送更新事件...');
      if (compiler.options.plugins.some(plugin => plugin instanceof HtmlWebpackPlugin)) {
        io.emit('message_iframe_updated');
      } else {
        io.emit('script_iframe_updated');
      }
    });
  }
}

let watcher: FSWatcher;
const dump = () => {
  exec('pnpm dump', { cwd: import.meta.dirname });
  console.info('\x1b[36m[schema_dump]\x1b[0m 已将所有 schema.ts 转换为 schema.json');
};
const dump_debounced = _.debounce(dump, 500, { leading: true, trailing: false });
function schema_dump(compiler: webpack.Compiler) {
  if (!compiler.options.watch) {
    dump_debounced();
    return;
  }
  if (!watcher) {
    watcher = watch('src', {
      awaitWriteFinish: true,
    }).on('all', (_event, path) => {
      if (path.endsWith('schema.ts')) {
        dump_debounced();
      }
    });
  }
}

let child_process: ChildProcess;
const bundle = () => {
  exec('pnpm sync bundle all', { cwd: import.meta.dirname });
  console.info('\x1b[36m[tavern_sync]\x1b[0m 已打包所有配置了的角色卡/世界书/预设');
};
const bundle_debounced = _.debounce(bundle, 500, { leading: true, trailing: false });
function tavern_sync(compiler: webpack.Compiler) {
  if (!compiler.options.watch) {
    bundle_debounced();
    return;
  }
  compiler.hooks.watchRun.tap('watch_tavern_sync', () => {
    if (!child_process) {
      child_process = spawn('pnpm', ['sync', 'watch', 'all', '-f'], {
        shell: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        cwd: import.meta.dirname,
        env: { ...process.env, FORCE_COLOR: '1' },
      });
      child_process.stdout?.on('data', (data: Buffer) => {
        console.info(
          data
            .toString()
            .trimEnd()
            .split('\n')
            .map(string => (/^\s*$/s.test(string) ? string : `\x1b[36m[tavern_sync]\x1b[0m ${string}`))
            .join('\n'),
        );
      });
      child_process.stderr?.on('data', (data: Buffer) => {
        console.error(
          data
            .toString()
            .trimEnd()
            .split('\n')
            .map(string => (/^\s*$/s.test(string) ? string : `\x1b[36m[tavern_sync]\x1b[0m ${string}`))
            .join('\n'),
        );
      });
      child_process.on('error', error => {
        console.error(`\x1b[31m[tavern_sync]\x1b[0m Error: ${error.message}`);
      });
    }
  });
  compiler.hooks.watchClose.tap('watch_tavern_sync', () => {
    child_process?.kill();
  });
  ['SIGINT', 'SIGTERM'].forEach(signal => {
    process.on(signal, () => {
      child_process?.kill();
    });
  });
}

function parse_configuration(entry: Entry): (_env: any, argv: any) => webpack.Configuration {
  const should_obfuscate = fs
    .readFileSync(path.join(import.meta.dirname, entry.script), 'utf-8')
    .includes('@obfuscate');
  const script_filepath = path.parse(entry.script);

  return (_env, argv) => ({
    experiments: {
      outputModule: true,
    },
    devtool: argv.mode === 'production' ? 'source-map' : 'eval-source-map',
    watchOptions: {
      ignored: ['**/dist', '**/node_modules'],
    },
    entry: path.join(import.meta.dirname, entry.script),
    target: 'browserslist',
    output: {
      devtoolNamespace: 'tavern_helper_template',
      devtoolModuleFilenameTemplate: info => {
        const resource_path = decodeURIComponent(info.resourcePath.replace(/^\.\//, ''));
        const is_direct = info.allLoaders === '';
        const is_vue_script =
          resource_path.match(/\.vue$/) &&
          info.query.match(/\btype=script\b/) &&
          !info.allLoaders.match(/\bts-loader\b/);

        return `${is_direct === true ? 'src' : 'webpack'}://${info.namespace}/${resource_path}${is_direct || is_vue_script ? '' : '?' + info.hash}`;
      },
      filename: `${script_filepath.name}.js`,
      path: path.join(
        import.meta.dirname,
        'dist',
        path.relative(import.meta.dirname, script_filepath.dir).startsWith('ygo')
          ? path.relative(import.meta.dirname, script_filepath.dir)
          : path.relative(import.meta.dirname, script_filepath.dir).replace(/^[^\\/]+[\\/]/, ''),
      ),
      chunkFilename: `${script_filepath.name}.[contenthash].chunk.js`,
      asyncChunks: true,
      clean: true,
      publicPath: '',
      library: {
        type: 'module',
      },
    },
    module: {
      rules: [
        {
          test: /\.vue$/,
          use: 'vue-loader',
          exclude: /node_modules/,
        },
        {
          oneOf: [
            {
              test: /\.tsx?$/,
              loader: 'ts-loader',
              options: {
                transpileOnly: true,
                onlyCompileBundledFiles: true,
                compilerOptions: {
                  noUnusedLocals: false,
                  noUnusedParameters: false,
                },
              },
              resourceQuery: /raw/,
              type: 'asset/source',
              exclude: /node_modules/,
            },
            {
              test: /\.(sa|sc)ss$/,
              use: ['postcss-loader', 'sass-loader'],
              resourceQuery: /raw/,
              type: 'asset/source',
              exclude: /node_modules/,
            },
            {
              test: /\.css$/,
              use: ['postcss-loader'],
              resourceQuery: /raw/,
              type: 'asset/source',
              exclude: /node_modules/,
            },
            {
              resourceQuery: /raw/,
              type: 'asset/source',
              exclude: /node_modules/,
            },
            {
              test: /\.tsx?$/,
              loader: 'ts-loader',
              options: {
                transpileOnly: true,
                onlyCompileBundledFiles: true,
                compilerOptions: {
                  noUnusedLocals: false,
                  noUnusedParameters: false,
                },
              },
              resourceQuery: /url/,
              type: 'asset/inline',
              exclude: /node_modules/,
            },
            {
              test: /\.(sa|sc)ss$/,
              use: ['postcss-loader', 'sass-loader'],
              resourceQuery: /url/,
              type: 'asset/inline',
              exclude: /node_modules/,
            },
            {
              test: /\.css$/,
              use: ['postcss-loader'],
              resourceQuery: /url/,
              type: 'asset/inline',
              exclude: /node_modules/,
            },
            {
              resourceQuery: /url/,
              type: 'asset/inline',
              exclude: /node_modules/,
            },
            {
              test: /\.tsx?$/,
              loader: 'ts-loader',
              options: {
                transpileOnly: true,
                onlyCompileBundledFiles: true,
                compilerOptions: {
                  noUnusedLocals: false,
                  noUnusedParameters: false,
                },
              },
              exclude: /node_modules/,
            },
            {
              test: /\.html$/,
              use: 'html-loader',
              exclude: /node_modules/,
            },
            {
              test: /\.md$/,
              use: [
                {
                  loader: 'html-loader',
                },
                {
                  loader: 'remark-loader',
                  options: {
                    remarkOptions: {
                      plugins: [RemarkHTML],
                    },
                  },
                },
              ],
            },
            {
              test: /\.ya?ml$/,
              loader: 'yaml-loader',
              options: { asStream: true },
              resourceQuery: /stream/,
            },
            {
              test: /\.ya?ml$/,
              loader: 'yaml-loader',
            },
          ].concat(
            entry.html === undefined
              ? ([
                  {
                    test: /\.vue\.s(a|c)ss$/,
                    use: [
                      { loader: 'vue-style-loader', options: { ssrId: true } },
                      { loader: 'css-loader', options: { url: false } },
                      'postcss-loader',
                      'sass-loader',
                    ],
                    exclude: /node_modules/,
                  },
                  {
                    test: /\.vue\.css$/,
                    use: [
                      { loader: 'vue-style-loader', options: { ssrId: true } },
                      { loader: 'css-loader', options: { url: false } },
                      'postcss-loader',
                    ],
                    exclude: /node_modules/,
                  },
                  {
                    test: /\.s(a|c)ss$/,
                    use: [
                      'style-loader',
                      { loader: 'css-loader', options: { url: false } },
                      'postcss-loader',
                      'sass-loader',
                    ],
                    exclude: /node_modules/,
                  },
                  {
                    test: /\.css$/,
                    use: ['style-loader', { loader: 'css-loader', options: { url: false } }, 'postcss-loader'],
                    exclude: /node_modules/,
                  },
                ] as any[])
              : ([
                  {
                    test: /\.s(a|c)ss$/,
                    use: [
                      MiniCssExtractPlugin.loader,
                      { loader: 'css-loader', options: { url: false } },
                      'postcss-loader',
                      'sass-loader',
                    ],
                    exclude: /node_modules/,
                  },
                  {
                    test: /\.css$/,
                    use: [
                      MiniCssExtractPlugin.loader,
                      { loader: 'css-loader', options: { url: false } },
                      'postcss-loader',
                    ],
                    exclude: /node_modules/,
                  },
                ] as any[]),
          ),
        },
      ],
    },
    resolve: {
      extensions: ['.ts', '.js', '.tsx', '.jsx', '.css'],
      plugins: [
        new TsconfigPathsPlugin({
          extensions: ['.ts', '.js', '.tsx', '.jsx'],
          configFile: path.join(import.meta.dirname, 'tsconfig.json'),
        }),
      ],
      alias: {},
    },
    plugins: (entry.html === undefined
      ? [new MiniCssExtractPlugin()]
      : [
          new HtmlWebpackPlugin({
            template: path.join(import.meta.dirname, entry.html),
            filename: path.parse(entry.html).base,
            scriptLoading: 'module',
            cache: false,
          }),
          new HtmlInlineScriptWebpackPlugin(),
          new MiniCssExtractPlugin(),
          new HTMLInlineCSSWebpackPlugin({
            styleTagFactory({ style }: { style: string }) {
              return `<style>${style}</style>`;
            },
          }),
        ]
    )
      .concat(
        { apply: watch_tavern_helper },
        { apply: schema_dump },
        { apply: tavern_sync },
        new VueLoaderPlugin(),
        unpluginAutoImport({
          dts: true,
          dtsMode: 'overwrite',
          imports: [
            'vue',
            'pinia',
            '@vueuse/core',
            { from: 'dedent', imports: [['default', 'dedent']] },
            { from: 'klona', imports: ['klona'] },
            { from: 'vue-final-modal', imports: ['useModal'] },
            { from: 'zod', imports: ['z'] },
            { from: 'type-fest', imports: [['*', 'TypeFest']], type: true },
          ],
        }),
        unpluginVueComponents({
          dts: true,
          syncMode: 'overwrite',
          // globs: ['src/panel/component/*.vue'],
          resolvers: [VueUseComponentsResolver(), VueUseDirectiveResolver()],
        }),
        new webpack.optimize.LimitChunkCountPlugin({ maxChunks: 1 }),
        new webpack.DefinePlugin({
          __VUE_OPTIONS_API__: false,
          __VUE_PROD_DEVTOOLS__: process.env.CI !== 'true',
          __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: false,
        }),
      )
      .concat(
        should_obfuscate
          ? [
              new WebpackObfuscator({
                controlFlowFlattening: true,
                numbersToExpressions: true,
                selfDefending: true,
                simplify: true,
                splitStrings: true,
                seed: 1,
              }),
            ]
          : [],
      ),
    optimization: {
      minimize: true,
      minimizer: [
        argv.mode === 'production'
          ? new TerserPlugin({
              terserOptions: { format: { quote_style: 1 }, mangle: { reserved: ['_', 'toastr', 'YAML', '$', 'z'] } },
            })
          : new TerserPlugin({
              extractComments: false,
              terserOptions: {
                format: { beautify: true, indent_level: 2 },
                compress: false,
                mangle: false,
              },
            }),
      ],
      splitChunks: {
        chunks: 'async',
        minSize: 20000,
        minChunks: 1,
        maxAsyncRequests: 30,
        maxInitialRequests: 30,
        cacheGroups: {
          vendor: {
            name: 'vendor',
            test: /[\\/]node_modules[\\/]/,
            priority: -10,
          },
          default: {
            name: 'default',
            minChunks: 2,
            priority: -20,
            reuseExistingChunk: true,
          },
        },
      },
    },
    externals: ({ context, request }, callback) => {
      if (!context || !request) {
        return callback();
      }

      if (
        request.startsWith('-') ||
        request.startsWith('.') ||
        request.startsWith('/') ||
        request.startsWith('!') ||
        request.startsWith('http') ||
        request.startsWith('@/') ||
        request.startsWith('@util/') ||
        path.isAbsolute(request) ||
        fs.existsSync(path.join(context, request)) ||
        fs.existsSync(request)
      ) {
        return callback();
      }

      if (
        ['vue', 'vue-router'].every(key => request !== key) &&
        ['pixi', 'react', 'vue'].some(key => request.includes(key))
      ) {
        return callback();
      }
      const global = {
        jquery: '$',
        lodash: '_',
        showdown: 'showdown',
        toastr: 'toastr',
        vue: 'Vue',
        'vue-router': 'VueRouter',
        yaml: 'YAML',
        zod: 'z',
      };
      if (request in global) {
        return callback(null, 'var ' + global[request as keyof typeof global]);
      }
      const cdn = {
        sass: 'https://jspm.dev/sass',
      };
      const package_json = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'package.json'), 'utf-8')) as {
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      };
      const package_versions = { ...package_json.devDependencies, ...package_json.dependencies };
      const version = package_versions[request]?.replace(/^[~^]/, '');
      const versioned_request = /^[.\d]+$/.test(version) ? `${request}@${version}` : request;
      return callback(
        null,
        'module-import ' +
          (cdn[request as keyof typeof cdn] ?? `https://testingcf.jsdelivr.net/npm/${versioned_request}/+esm`),
      );
    },
  });
}

function extensionConfigurations(mode: 'production' | 'development', output?: string): webpack.Configuration[] {
  const root = path.join(import.meta.dirname, 'ygo');
  const extension = path.join(root, 'src/extension');
  const resources = path.join(root, 'src/core/resources');
  const live = path.join(root, 'experiments/browser-duel/live');
  const baseline = path.join(root, 'work/browser-duel/20261029-W04/site');
  const outputRoot = path.resolve(output ?? path.join(import.meta.dirname, 'dist/mdpro3-duel'));
  const gameOutput = path.join(outputRoot, 'game');
  const coreHost = path.join(baseline, 'core-host.mjs');
  const session = path.join(live, 'session.ts');
  const manifest = JSON.parse(fs.readFileSync(path.join(extension, 'manifest.json'), 'utf8'));
  const resourceImports =
    "import { resourceFetch, resourceModuleURL } from '@mdpro3/ResourceLoader';\n" +
    "import { runtimeURL } from '@mdpro3/ResourceConfig';\n";
  let workerFile = '', gameHash = '';
  const compilationResult = (name: string, receive: (stats: webpack.Stats) => void) => ({
    apply(compiler: webpack.Compiler) {
      compiler.hooks.done.tap(name, stats => { if (!stats.hasErrors()) receive(stats); });
    },
  });
  const transpile = {
    test: /\.[cm]?ts$/,
    loader: require.resolve('ts-loader'),
    options: {
      configFile: path.join(import.meta.dirname, 'tsconfig.json'),
      transpileOnly: true,
      onlyCompileBundledFiles: true,
    },
  };
  const minimizer = [new TerserPlugin({ parallel: false, extractComments: false })];
  const worker: webpack.Configuration = {
    name: 'extension-worker', mode, devtool: false, target: 'webworker',
    entry: path.join(root, 'src/core/duel/browser/duel-worker.ts'),
    experiments: { outputModule: true },
    output: {
      path: gameOutput, filename: 'duel-worker.[contenthash:16].mjs',
      chunkFilename: 'pilot.[name].[contenthash:12].mjs', publicPath: '', library: { type: 'module' },
    },
    resolve: {
      extensions: ['.ts', '.mts', '.mjs', '.js', '.json'],
      alias: {
        '@mdpro3': resources,
        './core-host.mjs$': coreHost,
        './session.mjs$': session,
        './protocol.mjs$': path.join(live, 'protocol.ts'),
        './random.mjs$': path.join(live, 'random.ts'),
      },
      fallback: { module: false, fs: false, path: false, crypto: false },
    },
    module: { rules: [transpile] },
    plugins: [
      {
        apply(compiler) {
          compiler.hooks.compilation.tap('ExtensionWorkerResources', compilation => {
            // Adapt the same pinned core and LiveDuel sources as the standalone author build.
            webpack.NormalModule.getCompilationHooks(compilation).readResource.for(undefined).tap(
              { name: 'ExtensionWorkerResources', stage: -100 },
              ({ resourcePath }) => {
                if (resourcePath === session) {
                  return resourceImports + fs.readFileSync(session, 'utf8')
                    .replace(/import\s*\{\s*createWindbot\s*\}\s*from\s*['"]\.\/windbot\/client\.mjs['"];?/, '')
                    .replace('fetch(path)', 'resourceFetch(runtimeURL(path))')
                    .replace('await createWindbot(', 'await unsupportedWindbot(') +
                    "\nfunction unsupportedWindbot(_: unknown): never { throw Error('This worker uses TypeScript pilots'); }";
                }
                if (resourcePath === coreHost) {
                  return resourceImports + fs.readFileSync(coreHost, 'utf8')
                    .replace("import createOcgcore from './ocgcore.mjs';", '')
                    .replace('fetch(path)', 'resourceFetch(runtimeURL(path))')
                    .replace(
                      'const module=await createOcgcore();',
                      `const { default: createOcgcore } = await import(/* webpackIgnore: true */ await resourceModuleURL(runtimeURL('ocgcore.mjs')));
    const wasm = await resourceFetch(runtimeURL('ocgcore.wasm'));
    const module = await createOcgcore({ locateFile: name => runtimeURL(name), wasmBinary: new Uint8Array(await wasm.arrayBuffer()) });`,
                    );
                }
                return undefined;
              },
            );
          });
        },
      },
      compilationResult('FindPackagedWorker', stats => {
        const file = stats.compilation.entrypoints.get('main')?.getFiles().find(name => name.endsWith('.mjs'));
        if (!file) throw Error('找不到打包后的决斗 Worker');
        workerFile = file;
      }),
    ],
    optimization: { minimizer },
  };
  const gameBase: webpack.Configuration = require('./ygo/tools/native-field-preview.config.cjs');
  const game: webpack.Configuration = {
    ...gameBase,
    name: 'extension-game', dependencies: ['extension-worker'], mode, devtool: false,
    entry: path.join(extension, 'game-entry.ts'),
    output: {
      path: gameOutput, filename: 'game.[contenthash:16].js',
      chunkFilename: '[name].[contenthash:16].js', publicPath: 'auto',
    },
    plugins: [
      ...gameBase.plugins!.filter(plugin => !(plugin instanceof HtmlWebpackPlugin)),
      new HtmlWebpackPlugin({
        title: manifest.display_name,
        scriptLoading: 'defer',
        templateContent: '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MDPro3 决斗</title><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#030712;color:#eee}</style></head><body><div id="ygo-app" role="main">正在加载游戏程序…</div></body></html>',
      }),
      new webpack.DefinePlugin({
        __MDPRO3_RESOURCE_VERSION__: JSON.stringify(RESOURCE_VERSION),
        __MDPRO3_LOCAL_WORKER__: webpack.DefinePlugin.runtimeValue(() => JSON.stringify('./' + workerFile), true),
      }),
      {
        apply(compiler: webpack.Compiler) {
          compiler.hooks.thisCompilation.tap('CopyBasisTranscoder', compilation => {
            compilation.hooks.processAssets.tap({
              name: 'CopyBasisTranscoder', stage: webpack.Compilation.PROCESS_ASSETS_STAGE_SUMMARIZE,
            }, () => {
              const basisDir = path.join(import.meta.dirname, 'node_modules/three/examples/jsm/libs/basis');
              for (const file of ['basis_transcoder.js', 'basis_transcoder.wasm']) {
                const source = path.join(basisDir, file);
                if (!fs.existsSync(source)) continue;
                compilation.fileDependencies.add(source);
                compilation.emitAsset(`basis/${file}`, new webpack.sources.RawSource(fs.readFileSync(source)));
              }
            });
          });
        },
      },
      compilationResult('FindGameBuildId', stats => { gameHash = stats.hash ?? ''; }),
    ],
    optimization: { minimizer },
  };
  const host: webpack.Configuration = {
    name: 'extension-host', dependencies: ['extension-game'], mode, devtool: false, target: 'web',
    entry: path.join(extension, 'index.ts'),
    experiments: { outputModule: true },
    output: { path: outputRoot, filename: 'index.[contenthash:16].js', library: { type: 'module' } },
    resolve: { extensions: ['.ts', '.js'], extensionAlias: { '.js': ['.ts', '.js'] } },
    module: { rules: [transpile], parser: { javascript: { importMeta: false, url: false } } },
    plugins: [
      new webpack.DefinePlugin({
        __MDPRO3_EXTENSION_BUILD__: webpack.DefinePlugin.runtimeValue(() => JSON.stringify(gameHash), true),
        __MDPRO3_EXTENSION_BUILT_AT__: JSON.stringify(new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')),
      }),
      {
        apply(compiler) {
          compiler.hooks.thisCompilation.tap('ExtensionLayout', compilation => {
            const files = ['style.css', 'ygo-duel-card.regex.json', 'capability-contract.json', 'README.md'];
            compilation.hooks.processAssets.tap({
              name: 'ExtensionLayout', stage: webpack.Compilation.PROCESS_ASSETS_STAGE_SUMMARIZE,
            }, () => {
              for (const file of files) {
                const source = path.join(extension, file);
                compilation.fileDependencies.add(source);
                compilation.emitAsset(file, new webpack.sources.RawSource(fs.readFileSync(source)));
              }
            });
            compilation.hooks.processAssets.tap({
              name: 'ExtensionLayoutManifest', stage: webpack.Compilation.PROCESS_ASSETS_STAGE_REPORT,
            }, () => {
              const js = compilation.entrypoints.get('main')?.getFiles().find(name => name.endsWith('.js'));
              if (!js) throw Error('找不到打包后的宿主入口');
              const source = path.join(extension, 'manifest.json');
              compilation.fileDependencies.add(source);
              const content = JSON.parse(fs.readFileSync(source, 'utf8'));
              compilation.emitAsset('manifest.json', new webpack.sources.RawSource(JSON.stringify({ ...content, js }, null, 2) + '\n'));
            });
          });
        },
      },
    ],
    optimization: { minimizer },
  };
  return [worker, game, host];
}

export default function configurations(env: { extension?: boolean; output?: string } | undefined, argv: { mode?: string }) {
  return env?.extension
    ? extensionConfigurations(argv.mode === 'development' ? 'development' : 'production', env.output)
    : config.entries.map(entry => parse_configuration(entry)(env, argv));
}
