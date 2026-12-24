import { captureWithFingerprint } from '@fohte/service-kit/observability'
import type { OctoStsTokenCache } from '@fohte/service-kit/octo-sts'

const OCTO_STS_EXCHANGE_FAILED_FINGERPRINT =
  'adapters.github-client.octo-sts-exchange-failed'

export function createOctoStsAuthStrategy(tokenCache: OctoStsTokenCache) {
  return () => ({
    hook: async (
      request: (
        route: string,
        parameters: Record<string, unknown>,
      ) => Promise<unknown>,
      route: string,
      parameters: Record<string, unknown> = {},
    ): Promise<unknown> => {
      const tokenResult = await tokenCache.getToken()
      if (tokenResult.isErr()) {
        captureWithFingerprint(
          tokenResult.error,
          OCTO_STS_EXCHANGE_FAILED_FINGERPRINT,
        )
        // eslint-disable-next-line no-restricted-syntax -- interops with Octokit's throw-based request contract
        throw tokenResult.error
      }
      const headers = {
        ...((parameters['headers'] as Record<string, string> | undefined) ??
          {}),
        authorization: `token ${tokenResult.value}`,
      }
      return request(route, { ...parameters, headers })
    },
  })
}
