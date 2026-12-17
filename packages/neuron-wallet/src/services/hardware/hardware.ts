import type Transaction from '../../models/chain/transaction'
import WitnessArgs from '../../models/chain/witness-args'
import { serializeWitnessArgs } from '../../utils/serialization'
import { getExtraWitnesses, mergeSignedWitnesses, parseWitnessArgs } from '../../utils/witness'
import AddressService from '../../services/addresses'
import TransactionSender from '../../services/transaction-sender'
import Multisig from '../../models/multisig'
import WalletService from '../../services/wallets'
import DeviceSignIndexSubject from '../../models/subjects/device-sign-index-subject'
import type { DeviceInfo, ExtendedPublicKey, PublicKey } from './common'
import { hd } from '@ckb-lumos/lumos'
import AssetAccountInfo from '../../models/asset-account-info'

export abstract class Hardware {
  public deviceInfo: DeviceInfo
  public isConnected: boolean
  protected defaultPath = hd.AccountExtendedPublicKey.ckbAccountPath

  constructor(device: DeviceInfo) {
    this.deviceInfo = device
    this.isConnected = false
  }

  // @TODO: After multi-signature feature is complete, refactor this function into `TransactionSender#sign`.
  public async signTx(
    walletID: string,
    tx: Transaction,
    txHash: string,
    skipLastInputs: boolean = true,
    context?: RPC.RawTransaction[]
  ) {
    const wallet = WalletService.getInstance().get(walletID)
    const addressInfos = await AddressService.getAddressesByWalletId(walletID)
    const witnessSigningEntries = tx.inputs.slice(0, skipLastInputs ? -1 : tx.inputs.length).map((input, index) => {
      const lockArgs: string = input.lock!.args!
      const wit: WitnessArgs | string = tx.witnesses[index]
      const witnessArgs: WitnessArgs = parseWitnessArgs(wit)
      return {
        witnessArgs,
        lockHash: input.lockHash!,
        witness: '',
        lockArgs,
      }
    })

    // Witnesses beyond the inputs are covered by the sighash and must be included when signing
    const extraWitnesses = getExtraWitnesses(tx)

    const isMultisig =
      tx.inputs.length === 1 && tx.inputs[0].lock!.args.length === TransactionSender.MULTISIGN_ARGS_LENGTH

    const multiSignBlake160s = isMultisig
      ? addressInfos.map(i => {
          return {
            multiSignBlake160: Multisig.hash([i.blake160]),
            path: i.path,
          }
        })
      : []

    const findPath = (args: string) => {
      if (args.length === TransactionSender.MULTISIGN_ARGS_LENGTH) {
        return multiSignBlake160s.find(i => args.slice(0, 42) === i.multiSignBlake160)!.path
      } else if (args.length === 42) {
        return addressInfos.find(i => i.blake160 === args)!.path
      } else {
        const addressInfo = AssetAccountInfo.findSignPathForCheque(addressInfos, args)
        return addressInfo!.path
      }
    }

    const lockHashes = new Set(witnessSigningEntries.map(w => w.lockHash))

    for (const [index, lockHash] of [...lockHashes].entries()) {
      DeviceSignIndexSubject.next(index)
      const witnessesArgs = witnessSigningEntries.filter(w => w.lockHash === lockHash)
      // A 65-byte empty signature used as placeholder
      witnessesArgs[0].witnessArgs.setEmptyLock()

      const path = findPath(witnessesArgs[0].lockArgs)

      if (isMultisig) {
        const serializedWitnesses = witnessesArgs.map(value => {
          const args = value.witnessArgs
          if (index === 0) {
            return args
          }
          if (args.lock === undefined && args.inputType === undefined && args.outputType === undefined) {
            return '0x'
          }
          return serializeWitnessArgs(args.toSDK())
        })
        const blake160 = addressInfos.find(
          i => witnessesArgs[0].lockArgs.slice(0, 42) === Multisig.hash([i.blake160])
        )!.blake160
        const serializedMultiSign: string = Multisig.serialize([blake160])
        const witnesses = TransactionSender.signSingleMultiSignScript(
          path,
          serializedWitnesses,
          txHash,
          serializedMultiSign,
          wallet,
          1,
          extraWitnesses
        )
        const signature = await this.signTransaction(
          walletID,
          tx,
          witnesses.map(w => (typeof w === 'string' ? w : serializeWitnessArgs(w.toSDK()))).concat(extraWitnesses),
          path
        )
        const wit = witnesses[0] as WitnessArgs
        wit.lock = serializedMultiSign + signature
        witnesses[0] = serializeWitnessArgs(wit.toSDK())
        witnessesArgs[index].witness = witnesses[0]
        for (let i = 0; i < witnessesArgs.length; ++i) {
          witnessesArgs[i].witness = witnesses[i] as string
        }
      } else {
        const serializedWitnesses = witnessesArgs.map(value => {
          const args = value.witnessArgs
          if (args.lock === undefined && args.inputType === undefined && args.outputType === undefined) {
            return '0x'
          }
          return serializeWitnessArgs(args.toSDK())
        })
        const signature = await this.signTransaction(
          walletID,
          tx,
          serializedWitnesses.concat(extraWitnesses),
          path,
          context
        )
        witnessesArgs.forEach((entry, i) => {
          if (i === 0) {
            entry.witness = serializeWitnessArgs({
              lock: '0x' + signature,
              inputType: entry.witnessArgs.inputType ?? '',
              outputType: '',
            })
          } else {
            entry.witness = serializedWitnesses[i]
          }
        })
      }
    }

    tx.witnesses = mergeSignedWitnesses(tx.witnesses, witnessSigningEntries)
    tx.hash = txHash

    return tx
  }

  public abstract getPublicKey(path: string): Promise<PublicKey>
  public abstract getExtendedPublicKey(): Promise<ExtendedPublicKey>
  public abstract connect(hardwareInfo?: DeviceInfo): Promise<void>
  public abstract signMessage(path: string, messageHex: string): Promise<string>
  public abstract disconnect(): Promise<void>
  public abstract getAppVersion(): Promise<string>
  public abstract signTransaction(
    walletID: string,
    tx: Transaction,
    witnesses: string[],
    path: string,
    context?: RPC.RawTransaction[]
  ): Promise<string>
}

export type HardwareClass = new (device: DeviceInfo) => Hardware
