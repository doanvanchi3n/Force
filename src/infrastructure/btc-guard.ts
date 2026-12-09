import { authorizeBtc } from "../application/btc-access";
import type { BtcPermission } from "../contracts/btc-access";
import { btcStore } from "./btc-access";
import { btcToken, checkOwnerRequest } from "./http";

/**
 * Điểm vào bắt buộc cho route BTC US-07…11: kiểm Origin/Host, phiên `force_btc`
 * và membership của đúng `eventCode` với quyền cần thiết trước khi đọc/ghi dữ liệu.
 * Không nhận principal/role/event đã xác thực từ body, query hay toolbar.
 */
export async function authorizeBtcRequest(request: Request, eventCode: string, permission: BtcPermission, mutation = false) {
  checkOwnerRequest(request, mutation);
  return authorizeBtc(btcStore, btcToken(request), eventCode, permission);
}
