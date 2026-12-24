import { ChainIds } from "@airswap/utils";
import { Web3Provider } from "@ethersproject/providers";

import { BrowserProvider, Eip1193Provider, isError } from "ethers-v6";

// ENSv2 names only resolve correctly through the ENS Universal Resolver, which
// ethers supports since v6.17. The rest of the app still uses ethers v5, so the
// connected wallet is wrapped in a v6 provider for ENS calls only.
const callEns = async (
  library: Web3Provider,
  call: (provider: BrowserProvider) => Promise<string | null>
): Promise<string | null> => {
  const { chainId } = await library.getNetwork();

  // ENS only exists on Ethereum, but ethers v6 also queries the ENS registry
  // address on chains like BSC and Base, where it holds an unrelated contract
  if (chainId !== ChainIds.MAINNET && chainId !== ChainIds.SEPOLIA) {
    return null;
  }

  const provider = new BrowserProvider(
    library.provider as Eip1193Provider,
    chainId,
    { staticNetwork: true }
  );

  try {
    return await call(provider);
  } catch (error) {
    // The Universal Resolver reverts when a name or primary name is not set
    if (isError(error, "CALL_EXCEPTION")) {
      return null;
    }

    throw error;
  }
};

export const resolveEnsName = (library: Web3Provider, name: string) =>
  callEns(library, (provider) => provider.resolveName(name));

export const lookupEnsAddress = (library: Web3Provider, address: string) =>
  callEns(library, (provider) => provider.lookupAddress(address));
