import contract from '../../../assets/data/source_duel_message_contract.json' with { type: 'json' };
import type { CardAddress, DuelCardInput } from './DuelCardRuntime';

export { contract as duelMessageContract };
export interface DuelPacket {
  index: number;
  offset: number;
  opcode: number;
  payload: Uint8Array;
}
export interface WireGPS extends CardAddress {
  position: number;
}
export interface WireMove {
  code: number;
  from: WireGPS;
  to: WireGPS;
  reason: number;
}
const view = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const player = (value: number, nearPlayer: 0 | 1): 0 | 1 => {
  if (value !== 0 && value !== 1) throw new Error('Invalid wire player');
  return value === nearPlayer ? 0 : 1;
};
const length = (packet: DuelPacket, size: number) => {
  if (packet.payload.length !== size) throw new Error(`Invalid opcode ${packet.opcode} payload size`);
};

/** TcpHelper.GetPackages: function byte, uint32 LE payload length, payload.
 * No heuristic YRP/yrpx decompression or byte resynchronization. */
export function decodeDuelRecord(bytes: Uint8Array): DuelPacket[] {
  if (!(bytes instanceof Uint8Array) || bytes.length > 64 * 1024 * 1024)
    throw new Error('Invalid/oversized MDPro3 record');
  const packets: DuelPacket[] = [],
    data = view(bytes);
  for (let offset = 0; offset < bytes.length;) {
    if (bytes.length - offset < 5 || packets.length >= 100000)
      throw new Error('Truncated/oversized MDPro3 record header');
    const size = data.getUint32(offset + 1, true);
    if (size > 1024 * 1024 || offset + 5 + size > bytes.length)
      throw new Error('Truncated/oversized MDPro3 record payload');
    packets.push({
      index: packets.length,
      offset,
      opcode: bytes[offset],
      payload: bytes.slice(offset + 5, offset + 5 + size),
    });
    offset += 5 + size;
  }
  return packets;
}

export function decodeGameMessage(bytes: Uint8Array, index: number): DuelPacket {
  if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.length > 1024 * 1024 + 1)
    throw new Error('Invalid GameMsg packet');
  return { index, offset: -1, opcode: bytes[0], payload: bytes.slice(1) };
}

export function decodeWireMove(packet: DuelPacket, nearPlayer: 0 | 1): WireMove {
  if (packet.opcode !== contract.opcodes.Move) throw new Error('Not a Move packet');
  length(packet, contract.move.payload_bytes);
  const data = view(packet.payload);
  const gps = (offset: number): WireGPS => ({
    controller: player(packet.payload[offset], nearPlayer),
    location: packet.payload[offset + 1],
    sequence: packet.payload[offset + 2],
    position: packet.payload[offset + 3],
  });
  return { code: data.getUint32(0, true), from: gps(4), to: gps(8), reason: data.getUint32(12, true) };
}

/** ReloadField provides addresses, not card codes. Subsequent ShuffleHand or
 * Move packets provide revealed codes. Preserve that distinction. */
export function decodeReloadField(packet: DuelPacket, nearPlayer: 0 | 1, prefix: string): DuelCardInput[] {
  if (packet.opcode !== contract.opcodes.ReloadField) throw new Error('Not ReloadField');
  const bytes = packet.payload;
  let offset = 0;
  const read = () => {
    if (offset >= bytes.length) throw new Error('Truncated ReloadField');
    return bytes[offset++];
  };
  read(); // source master rule byte
  const cards: DuelCardInput[] = [];
  const add = (controller: 0 | 1, location: number, sequence: number, position: number) =>
    cards.push({ id: `${prefix}:card:${cards.length}`, code: 0, controller, location, sequence, position });
  for (let wire = 0; wire < 2; wire++) {
    const controller = player(wire, nearPlayer);
    for (let i = 0; i < 4; i++) read(); // LP
    for (let i = 0; i < 7; i++)
      if (read()) {
        const position = read(),
          overlays = read();
        add(controller, 4, i, position);
        for (let child = 0; child < overlays; child++) add(controller, 4 | 128, i, child);
      }
    for (let i = 0; i < 8; i++) if (read()) add(controller, 8, i, read());
    for (const location of [1, 2, 16, 32]) {
      const count = read();
      for (let i = 0; i < count; i++) add(controller, location, i, location < 4 ? 2 : 1);
    }
    const extra = read(),
      faceUp = read();
    if (faceUp > extra) throw new Error('Invalid extra deck counts');
    for (let i = 0; i < extra; i++) add(controller, 64, i, i >= extra - faceUp ? 1 : 2);
  }
  const chains = read();
  if (offset + chains * 15 !== bytes.length) throw new Error('Invalid ReloadField trailing chains');
  return cards;
}

export function decodeShuffleHand(packet: DuelPacket, nearPlayer: 0 | 1) {
  if (packet.payload.length < 2) throw new Error('Truncated ShuffleHand');
  const count = packet.payload[1];
  length(packet, 2 + count * 4);
  return {
    controller: player(packet.payload[0], nearPlayer),
    codes: Array.from({ length: count }, (_, i) => view(packet.payload).getUint32(2 + 4 * i, true) & 0x7fffffff),
  };
}
