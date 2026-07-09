"""Quản lý nhà — panel tự quản lý phòng + bật/tắt thiết bị.

- Đăng ký panel "Nhà tôi" trên sidebar.
- Lưu cấu hình phòng (danh sách phòng + thiết bị mỗi phòng) vào /config/.storage
  qua Store -> đồng bộ cho mọi máy/điện thoại, cả khi truy cập từ xa.
- Cung cấp 2 lệnh WebSocket: quan_ly_nha/get (đọc) và quan_ly_nha/save (ghi).
"""
import logging
import os

import voluptuous as vol

from homeassistant.components import frontend, panel_custom, websocket_api
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store

_LOGGER = logging.getLogger(__name__)

DOMAIN = "quan_ly_nha"
PANEL_URL = "/quan_ly_nha/panel.js"
PANEL_VER = "5"  # tăng mỗi lần sửa panel để chống cache
PANEL_URL_V = f"{PANEL_URL}?v={PANEL_VER}"
PANEL_PATH = "nha-toi"


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    panel_js = os.path.join(os.path.dirname(__file__), "panel.js")

    # Bộ nhớ lưu cấu hình phòng
    store = Store(hass, 1, DOMAIN)
    data = hass.data.setdefault(DOMAIN, {})
    data["store"] = store

    # Phục vụ file JS của panel (chỉ đăng ký 1 lần / phiên HA, tránh lỗi khi reload)
    if not data.get("static_registered"):
        data["static_registered"] = True
        await hass.http.async_register_static_paths(
            [StaticPathConfig(PANEL_URL, panel_js, False)]
        )

    # Panel trên sidebar
    if PANEL_PATH not in hass.data.get(frontend.DATA_PANELS, {}):
        await panel_custom.async_register_panel(
            hass,
            frontend_url_path=PANEL_PATH,
            webcomponent_name="nha-toi-panel",
            module_url=PANEL_URL_V,
            sidebar_title="Nhà tôi",
            sidebar_icon="mdi:home-account",
            require_admin=False,
            config={},
        )

    # Đăng ký lệnh WebSocket (chỉ 1 lần)
    if not data.get("ws_registered"):
        data["ws_registered"] = True
        websocket_api.async_register_command(hass, ws_get_rooms)
        websocket_api.async_register_command(hass, ws_save_rooms)

    _LOGGER.info("Quản lý nhà: đã nạp panel + lệnh WebSocket")
    return True


@websocket_api.websocket_command({vol.Required("type"): "quan_ly_nha/get"})
@websocket_api.async_response
async def ws_get_rooms(hass: HomeAssistant, connection, msg) -> None:
    store: Store = hass.data[DOMAIN]["store"]
    data = await store.async_load() or {"rooms": []}
    connection.send_result(msg["id"], data)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "quan_ly_nha/save",
        vol.Required("rooms"): list,
    }
)
@websocket_api.async_response
async def ws_save_rooms(hass: HomeAssistant, connection, msg) -> None:
    store: Store = hass.data[DOMAIN]["store"]
    await store.async_save({"rooms": msg["rooms"]})
    connection.send_result(msg["id"], {"ok": True})


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    if PANEL_PATH in hass.data.get(frontend.DATA_PANELS, {}):
        frontend.async_remove_panel(hass, PANEL_PATH)
    return True
