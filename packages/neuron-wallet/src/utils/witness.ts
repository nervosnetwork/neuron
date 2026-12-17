import { blockchain, bytes } from '@ckb-lumos/lumos/codec'
import WitnessArgs from '../models/chain/witness-args'
import type Transaction from '../models/chain/transaction'

const PLACEHOLDER_WITNESSES = new Set(['', '0x'])

/**
 * Convert a witness into WitnessArgs for signing.
 *
 * - WitnessArgs instances are used as is.
 * - Strings are parsed as serialized WitnessArgs when possible, so that existing
 *   inputType/outputType data is kept.
 * - Empty placeholders and unrecognized raw data fall back to an empty WitnessArgs.
 */
export const parseWitnessArgs = (witness: WitnessArgs | string | undefined): WitnessArgs => {
  if (witness instanceof WitnessArgs) {
    return witness
  }
  if (typeof witness === 'string' && !PLACEHOLDER_WITNESSES.has(witness)) {
    try {
      const { lock, inputType, outputType } = blockchain.WitnessArgs.unpack(bytes.bytify(witness))
      return WitnessArgs.fromObject({ lock, inputType, outputType })
    } catch {
      // Not a serialized WitnessArgs, e.g. raw witness data for a custom script.
    }
  }
  return WitnessArgs.generateEmpty()
}

/**
 * Witnesses at index >= inputs.length are covered by the default lock's sighash
 * (see https://github.com/nervosnetwork/ckb-system-scripts/wiki/How-to-sign-transaction#signing)
 * and must be included when signing.
 */
export const getExtraWitnesses = (tx: Transaction): string[] => {
  return tx.witnessesAsString().slice(tx.inputs.length)
}

/**
 * Merge signed witnesses back into the original witness list, preserving extra
 * witnesses and witnesses of inputs that were not signed (e.g. ignored locks).
 */
export const mergeSignedWitnesses = (
  originalWitnesses: (WitnessArgs | string)[],
  entries: { witness: string }[]
): (WitnessArgs | string)[] => {
  const witnesses = originalWitnesses.slice()
  entries.forEach((entry, index) => {
    if (entry.witness) {
      witnesses[index] = entry.witness
    }
  })
  for (let index = 0; index < entries.length; index++) {
    if (witnesses[index] === undefined) {
      witnesses[index] = '0x'
    }
  }
  return witnesses
}
