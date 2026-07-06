"""Config flow tối giản cho Quản lý nhà (1 lần bấm là xong)."""
from homeassistant import config_entries

from . import DOMAIN


class QuanLyNhaConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    VERSION = 1

    async def async_step_user(self, user_input=None):
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")
        return self.async_create_entry(title="Quản lý nhà", data={})
