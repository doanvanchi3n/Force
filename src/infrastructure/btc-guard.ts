import { authorizeBtc, requireBtcCapability } from "../application/btc-access";
import type { BtcPermission, GlobalCapability } from "../contracts/btc-access";
import { btcStore } from "./btc-access";
import { btcToken, checkOwnerRequest } from "./http";

/**
 * Điểm vào bắt buộc cho route BTC theo từng sự kiện: kiểm Origin/Host, phiên `force_btc`
 * và membership của đúng `eventCode` với quyền cần thiết trước khi đọc/ghi dữ liệu.
 * Không nhận principal/role/event đã xác thực từ body, query hay toolbar.
 */
export async function authorizeBtcRequest(
  request: Request,
  eventCode: string,
  permission: BtcPermission,
  mutation = false,
) {
  checkOwnerRequest(request, mutation);
  return authorizeBtc(btcStore, btcToken(request), eventCode, permission);
}

/**
 * Điểm vào cho route BTC cấp hệ thống (quản lý người dùng, tạo sự kiện, quản lý CLB):
 * kiểm Origin/Host, phiên `force_btc` và GlobalCapability tương ứng.
 */
export async function authorizeGlobalBtcRequest(
  request: Request,
  capability: GlobalCapability,
  mutation = false,
  message?: string,
) {
  checkOwnerRequest(request, mutation);
  return requireBtcCapability(btcStore, btcToken(request), capability, message);
}
