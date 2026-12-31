import { type ExecutionContext, Injectable } from '@nestjs/common';
import {
  ThrottlerGuard,
  type ThrottlerLimitDetail,
} from '@nestjs/throttler';

/**
 * `ThrottlerGuard`, plus a plain `Retry-After` (seconds) on every 429. The
 * stock guard sends it only for the throttler named `default`; the others
 * get `Retry-After-<name>`, which clients don't read.
 */
@Injectable()
export class RateLimitGuard extends ThrottlerGuard {
  protected override async throwThrottlingException(
    context: ExecutionContext,
    detail: ThrottlerLimitDetail,
  ): Promise<void> {
    const { res } = this.getRequestResponse(context);
    this.setResponseHeader(
      res,
      'Retry-After',
      Math.max(1, detail.timeToBlockExpire),
    );
    return super.throwThrottlingException(context, detail);
  }
}
