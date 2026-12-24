import { Web3Provider } from "@ethersproject/providers";

import { AbiCoder, Interface } from "ethers-v6";

import { lookupEnsAddress, resolveEnsName } from "./ens";

const universalResolver = "0xeEeEEEeE14D718C2B47D9923Deab1335E144EeEe";
const resolver = "0x1111111111111111111111111111111111111111";
const account = "0x2222222222222222222222222222222222222222";

const abi = new Interface([
  "function requireResolver(bytes) view returns ((bytes name, uint256 offset, bytes32 node, address resolver, bool extended))",
  "function reverse(bytes, uint256) view returns (string primary, address resolver, address reverseResolver)",
  "error ResolverNotFound(bytes name)",
]);

const getLibrary = (respond: (to: string) => string, chainId = "0x1") =>
  new Web3Provider({
    request: async ({ method, params }) => {
      if (method === "eth_chainId") return chainId;
      if (method === "eth_call") return respond(params?.[0].to.toLowerCase());
      throw new Error(`unexpected method ${method}`);
    },
  });

const revertWithResolverNotFound = (): string => {
  throw Object.assign(new Error("execution reverted"), {
    code: 3,
    data: abi.encodeErrorResult("ResolverNotFound", ["0x00"]),
  });
};

describe("ens", () => {
  it("should resolve a name with the resolver found by the Universal Resolver", async () => {
    const library = getLibrary((to) =>
      to === universalResolver.toLowerCase()
        ? abi.encodeFunctionResult("requireResolver", [
            ["0x00", 0, `0x${"00".repeat(32)}`, resolver, false],
          ])
        : AbiCoder.defaultAbiCoder().encode(["address"], [account])
    );

    expect(await resolveEnsName(library, "airswap.eth")).toBe(account);
  });

  it("should look up a primary name with the Universal Resolver", async () => {
    const library = getLibrary((to) => {
      expect(to).toBe(universalResolver.toLowerCase());

      return abi.encodeFunctionResult("reverse", [
        "airswap.eth",
        resolver,
        resolver,
      ]);
    });

    expect(await lookupEnsAddress(library, account)).toBe("airswap.eth");
  });

  it("should return null when no name is set", async () => {
    const library = getLibrary(revertWithResolverNotFound);

    expect(await resolveEnsName(library, "airswap.eth")).toBeNull();
    expect(await lookupEnsAddress(library, account)).toBeNull();
  });

  it("should not query networks without ENS", async () => {
    const respond = jest.fn();
    const library = getLibrary(respond, "0x38");

    expect(await resolveEnsName(library, "airswap.eth")).toBeNull();
    expect(await lookupEnsAddress(library, account)).toBeNull();
    expect(respond).not.toHaveBeenCalled();
  });
});
