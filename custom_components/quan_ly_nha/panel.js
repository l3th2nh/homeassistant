/*
 * Quản lý nhà — panel "Nhà tôi" (native HA, Shadow DOM).
 * - Mỗi phòng = 1 tab. Click tab để xem/điều khiển thiết bị phòng đó.
 * - Thêm thiết bị: chọn loại (Công tắc / Quạt / Điều hòa) + đặt tên hiển thị riêng + gán entity.
 *     · Công tắc -> chỉ bật/tắt
 *     · Quạt     -> bật/tắt + thanh trượt tốc độ
 *     · Điều hòa -> bật/tắt + thanh trượt nhiệt độ (kèm nhiệt độ hiện tại)
 * - Tạo/sửa/xóa phòng & thiết bị ngay trên page. Lưu lên máy chủ qua WebSocket (đồng bộ mọi nơi).
 */

const TYPES = {
  switch: { label: "Công tắc", domains: ["switch", "light", "input_boolean"] },
  fan: { label: "Quạt", domains: ["fan"] },
  climate: { label: "Điều hòa", domains: ["climate"] },
};

const STYLE = `
<style>
:host{
  --bg:#16141b;--bg-2:#1d1a23;--panel:#221f2b;--panel-2:#2a2633;
  --line:rgba(255,255,255,.08);--line-strong:rgba(255,255,255,.14);
  --text:#f3efe9;--muted:#a59eb4;--faint:#6f6980;
  --c-switch:#ffb24c;--c-fan:#4fd6c4;--c-climate:#62a8ef;
  --danger:#f0676a;--ok:#5fd29a;--radius:18px;--shadow:0 10px 40px -18px rgba(0,0,0,.7);
  --font:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;--mono:ui-monospace,Menlo,monospace;
  display:block;min-height:100vh;color:var(--text);font-family:var(--font);
  background:radial-gradient(1100px 600px at 80% -10%,rgba(98,168,239,.10),transparent 60%),
             radial-gradient(900px 500px at 0% 110%,rgba(255,178,76,.07),transparent 55%),var(--bg);
}
*{box-sizing:border-box}
.wrap{max-width:1080px;margin:0 auto;padding:14px 18px 80px}
.topbar{display:flex;align-items:center;gap:12px;margin-bottom:20px}
.menu{width:42px;height:42px;border-radius:12px;flex:none;background:var(--panel);border:1px solid var(--line);
  color:var(--muted);font-size:20px;display:grid;place-items:center;cursor:pointer}
.menu:hover{border-color:var(--line-strong);color:var(--text)}
.brand h1{font-weight:700;font-size:21px;letter-spacing:-.02em;margin:0;line-height:1.05}
.brand .sub{font-size:12.5px;color:var(--faint)}
.tabs{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;margin-bottom:18px}
.tabs::-webkit-scrollbar{height:6px}
.tabs::-webkit-scrollbar-thumb{background:var(--line-strong);border-radius:6px}
.tab{flex:none;display:inline-flex;align-items:center;gap:9px;padding:11px 17px;border-radius:13px;cursor:pointer;
  background:var(--panel);border:1px solid var(--line);color:var(--muted);font-weight:500;font-size:14.5px;transition:.18s;white-space:nowrap}
.tab:hover{border-color:var(--line-strong);color:var(--text)}
.tab.active{background:linear-gradient(180deg,var(--panel-2),var(--panel));color:var(--text);
  border-color:var(--line-strong);box-shadow:0 0 0 1px var(--line-strong) inset,var(--shadow)}
.tab .count{font-size:11.5px;font-weight:600;min-width:20px;height:20px;padding:0 6px;border-radius:999px;
  display:inline-grid;place-items:center;background:rgba(255,255,255,.06);color:var(--faint);font-family:var(--mono)}
.tab.active .count.on{background:rgba(255,178,76,.16);color:var(--c-switch)}
.tab.add{color:var(--faint);font-weight:600;border-style:dashed}
.tab.add:hover{color:var(--text)}
.room-head{display:flex;align-items:center;gap:12px;margin-bottom:16px;flex-wrap:wrap}
.room-head h2{font-weight:700;font-size:19px;margin:0;letter-spacing:-.01em}
.room-head .meta{font-size:13px;color:var(--faint);margin-right:auto}
.btn{display:inline-flex;align-items:center;gap:8px;padding:10px 15px;border-radius:12px;font-weight:500;font-size:14px;
  cursor:pointer;border:1px solid var(--line);background:var(--panel);color:var(--text);transition:.18s;font-family:inherit}
.btn:hover{border-color:var(--line-strong)}
.btn svg{width:16px;height:16px}
.btn.primary{background:var(--text);color:#1a1820;border-color:transparent;font-weight:600}
.btn.primary:hover{opacity:.9}
.btn.ghost{background:transparent}
.btn.tiny{padding:7px 11px;font-size:13px;border-radius:10px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(248px,1fr));gap:14px}
.card{position:relative;background:var(--panel);border:1px solid var(--line);border-radius:var(--radius);padding:18px;
  min-height:152px;display:flex;flex-direction:column;gap:14px;overflow:hidden;
  transition:border-color .25s,box-shadow .35s,background .35s;--glow:var(--c-switch)}
.card.t-fan{--glow:var(--c-fan)}
.card.t-climate{--glow:var(--c-climate)}
.card::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;
  background:radial-gradient(120% 80% at 50% -10%,color-mix(in srgb,var(--glow) 22%,transparent),transparent 70%);opacity:0;transition:opacity .35s}
.card.on{border-color:color-mix(in srgb,var(--glow) 45%,var(--line));
  box-shadow:0 0 0 1px color-mix(in srgb,var(--glow) 28%,transparent) inset,0 14px 38px -20px color-mix(in srgb,var(--glow) 80%,transparent)}
.card.on::before{opacity:1}
.card-top{display:flex;align-items:flex-start;gap:12px;position:relative;z-index:1}
.dev-ic{width:42px;height:42px;border-radius:12px;flex:none;display:grid;place-items:center;
  background:var(--panel-2);border:1px solid var(--line);color:var(--faint);transition:.3s}
.card.on .dev-ic{color:var(--glow);border-color:color-mix(in srgb,var(--glow) 40%,transparent);background:color-mix(in srgb,var(--glow) 12%,var(--panel-2))}
.dev-ic svg{width:22px;height:22px}
.dev-meta{min-width:0;flex:1}
.dev-name{font-weight:600;font-size:15.5px;line-height:1.25;word-break:break-word}
.dev-ent{font-family:var(--mono);font-size:11px;color:var(--faint);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dev-state{font-size:12.5px;color:var(--faint);margin-top:3px;font-weight:500}
.card.on .dev-state{color:color-mix(in srgb,var(--glow) 75%,var(--text))}
.kebab{position:absolute;top:14px;right:14px;width:28px;height:28px;border-radius:8px;z-index:2;border:none;background:transparent;
  color:var(--faint);cursor:pointer;display:grid;place-items:center;opacity:.5;transition:.2s}
.card:hover .kebab{opacity:1}
.kebab:hover{background:var(--panel-2);color:var(--text)}
.kebab svg{width:18px;height:18px}
.card-bottom{margin-top:auto;display:flex;flex-direction:column;gap:12px;position:relative;z-index:1}
.switch{--w:52px;width:var(--w);height:30px;border-radius:999px;flex:none;cursor:pointer;background:var(--panel-2);
  border:1px solid var(--line-strong);position:relative;transition:.28s}
.switch .knob{position:absolute;top:2px;left:2px;width:24px;height:24px;border-radius:50%;background:var(--faint);transition:.28s cubic-bezier(.34,1.56,.64,1)}
.card.on .switch{background:color-mix(in srgb,var(--glow) 32%,var(--panel-2));border-color:var(--glow)}
.card.on .switch .knob{left:calc(var(--w) - 26px);background:var(--glow);box-shadow:0 0 12px var(--glow)}
.toggle-row{display:flex;align-items:center;justify-content:space-between;gap:10px}
.toggle-row .lbl{font-size:13px;color:var(--muted);font-weight:500}
.slider-row{display:flex;flex-direction:column;gap:8px;transition:opacity .25s}
.slider-row.disabled{opacity:.4;pointer-events:none}
.slider-head{display:flex;justify-content:space-between;align-items:baseline;font-size:13px}
.slider-head .k{color:var(--muted)}
.slider-head .v{font-family:var(--mono);font-weight:500;color:var(--text)}
.slider-head .v b{color:var(--glow);font-size:16px}
input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:6px;border-radius:999px;
  background:linear-gradient(90deg,var(--glow) var(--p,50%),var(--panel-2) var(--p,50%));outline:none;cursor:pointer}
input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:18px;height:18px;border-radius:50%;background:#fff;border:3px solid var(--glow);box-shadow:0 2px 8px rgba(0,0,0,.4)}
input[type=range]::-moz-range-thumb{width:18px;height:18px;border-radius:50%;background:#fff;border:3px solid var(--glow)}
.climate-curr{font-size:11.5px;color:var(--faint);font-family:var(--mono)}
.card.add-tile{border-style:dashed;align-items:center;justify-content:center;cursor:pointer;color:var(--faint);background:transparent;text-align:center;gap:8px}
.card.add-tile:hover{border-color:var(--line-strong);color:var(--text)}
.card.add-tile svg{width:26px;height:26px}
.card.add-tile span{font-size:14px;font-weight:500}
.empty{text-align:center;padding:56px 20px;color:var(--faint)}
.empty h3{color:var(--muted);font-weight:600;margin:0 0 8px;font-size:17px}
.empty p{margin:0 0 20px;font-size:14px;line-height:1.55}
.scrim{position:fixed;inset:0;background:rgba(8,7,11,.66);backdrop-filter:blur(4px);display:none;align-items:center;justify-content:center;padding:20px;z-index:50}
.scrim.show{display:flex}
.modal{width:100%;max-width:440px;background:var(--bg-2);border:1px solid var(--line-strong);border-radius:20px;box-shadow:var(--shadow);padding:24px;animation:pop .22s ease}
@keyframes pop{from{transform:translateY(12px) scale(.98);opacity:0}}
.modal h3{font-weight:600;font-size:18px;margin:0 0 4px}
.modal .desc{font-size:13px;color:var(--faint);margin:0 0 18px;line-height:1.5}
.field{margin-bottom:16px}
.field label{display:block;font-size:13px;color:var(--muted);font-weight:500;margin-bottom:7px}
.field input,.field select{width:100%;padding:12px 13px;border-radius:11px;font-size:14.5px;font-family:inherit;
  background:var(--panel);border:1px solid var(--line-strong);color:var(--text);outline:none;transition:.2s}
.field input:focus,.field select:focus{border-color:var(--c-climate)}
.field input::placeholder{color:var(--faint)}
.field .hint{font-size:11.5px;color:var(--faint);margin-top:6px;line-height:1.45}
.type-pick{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}
.type-pick .opt{border:1px solid var(--line-strong);border-radius:12px;padding:13px 8px;text-align:center;cursor:pointer;transition:.18s;
  color:var(--muted);background:var(--panel);display:flex;flex-direction:column;align-items:center;gap:7px;font-size:12.5px;font-weight:500}
.type-pick .opt svg{width:22px;height:22px;color:var(--faint);transition:.2s}
.type-pick .opt:hover{border-color:var(--line-strong)}
.type-pick .opt.sel[data-t=switch]{border-color:var(--c-switch);color:var(--c-switch)}
.type-pick .opt.sel[data-t=switch] svg{color:var(--c-switch)}
.type-pick .opt.sel[data-t=fan]{border-color:var(--c-fan);color:var(--c-fan)}
.type-pick .opt.sel[data-t=fan] svg{color:var(--c-fan)}
.type-pick .opt.sel[data-t=climate]{border-color:var(--c-climate);color:var(--c-climate)}
.type-pick .opt.sel[data-t=climate] svg{color:var(--c-climate)}
.icon-pick{display:grid;grid-template-columns:repeat(auto-fill,minmax(76px,1fr));gap:8px}
.iopt{border:1px solid var(--line-strong);border-radius:12px;padding:11px 6px;text-align:center;cursor:pointer;transition:.18s;
  color:var(--muted);background:var(--panel);display:flex;flex-direction:column;align-items:center;gap:6px;font-size:12px;font-weight:500}
.iopt svg{width:22px;height:22px;color:var(--faint);transition:.2s}
.iopt:hover{border-color:var(--line-strong);color:var(--text)}
.iopt.sel{border-color:var(--c-fan);color:var(--c-fan)}
.iopt.sel svg{color:var(--c-fan)}
.modal-actions{display:flex;gap:10px;margin-top:20px}
.modal-actions .btn{flex:1;justify-content:center}
.del-link{background:none;border:none;color:var(--danger);font-size:13px;cursor:pointer;padding:8px 0;margin-top:2px;font-family:inherit}
.del-link:hover{text-decoration:underline}
.sheet{position:fixed;z-index:60;background:var(--bg-2);border:1px solid var(--line-strong);border-radius:12px;box-shadow:var(--shadow);padding:6px;min-width:160px;display:none}
.sheet.show{display:block}
.sheet button{display:flex;align-items:center;gap:10px;width:100%;padding:9px 11px;border:none;background:none;color:var(--text);font-size:13.5px;font-family:inherit;border-radius:8px;cursor:pointer;text-align:left}
.sheet button:hover{background:var(--panel)}
.sheet button.danger{color:var(--danger)}
.sheet button svg{width:16px;height:16px}
.btn-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:8px}
.rbtn{padding:11px 10px;border-radius:12px;border:1px solid var(--line-strong);background:var(--panel-2);color:var(--text);
  font-size:13.5px;font-weight:500;font-family:inherit;cursor:pointer;transition:transform .1s,background .2s,border-color .2s,color .2s;
  text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rbtn:hover{border-color:var(--c-fan);color:var(--c-fan)}
.rbtn:active,.rbtn.pressed{transform:scale(.93);background:color-mix(in srgb,var(--c-fan) 24%,var(--panel-2));border-color:var(--c-fan);color:var(--c-fan)}
.rbtn.missing{opacity:.45;text-decoration:line-through}
.brow{display:flex;gap:8px;align-items:center;margin-bottom:8px}
.brow input,.brow select{padding:9px 10px;border-radius:10px;background:var(--panel);border:1px solid var(--line-strong);
  color:var(--text);font-size:13.5px;font-family:inherit;outline:none;min-width:0}
.brow input:focus,.brow select:focus{border-color:var(--c-fan)}
.brow .brow-label{flex:0 0 34%}
.brow .brow-entity{flex:1}
.brow .brow-del{flex:none;width:34px;height:34px;padding:0;border-radius:9px;border:1px solid var(--line-strong);
  background:var(--panel);color:var(--danger);cursor:pointer;font-size:13px}
.brow .brow-del:hover{background:var(--panel-2)}
.brow .brow-entity.ent-choose{flex:1;display:flex;flex-direction:column;align-items:flex-start;gap:1px;text-align:left;
  padding:7px 10px;height:auto;background:var(--panel);border:1px solid var(--line-strong);border-radius:10px;color:var(--text);cursor:pointer;overflow:hidden}
.ent-choose .ec-name{font-size:13px;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ent-choose .ec-id{font-family:var(--mono);font-size:10px;color:var(--faint);max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ent-choose.empty .ec-name{color:var(--faint)}
.ent-choose:hover{border-color:var(--c-fan)}
.ent-modal{width:100%;max-width:560px;height:86vh;background:var(--bg-2);border:1px solid var(--line-strong);border-radius:20px;
  box-shadow:var(--shadow);display:flex;flex-direction:column;overflow:hidden;animation:pop .22s ease}
.ent-head{display:flex;align-items:center;justify-content:space-between;padding:18px 20px 12px}
.ent-head h3{margin:0;font-size:18px;font-weight:600}
.ent-close{width:34px;height:34px;border-radius:9px;border:1px solid var(--line-strong);background:var(--panel);color:var(--muted);cursor:pointer;font-size:13px}
.ent-close:hover{color:var(--text)}
.ent-search{margin:0 20px 10px;padding:12px 13px;border-radius:11px;background:var(--panel);border:1px solid var(--line-strong);
  color:var(--text);font-size:14.5px;font-family:inherit;outline:none}
.ent-search:focus{border-color:var(--c-fan)}
.ent-allrow{display:flex;align-items:center;gap:8px;margin:0 20px 12px;font-size:12.5px;color:var(--muted);cursor:pointer;user-select:none}
.ent-allrow input{width:16px;height:16px;accent-color:var(--c-fan)}
.ent-list{flex:1;overflow-y:auto;padding:2px 12px 14px}
.ent-list::-webkit-scrollbar{width:8px}
.ent-list::-webkit-scrollbar-thumb{background:var(--line-strong);border-radius:8px}
.ent-item{display:flex;align-items:center;gap:12px;padding:11px 12px;border-radius:12px;cursor:pointer;border:1px solid transparent;transition:.14s}
.ent-item:hover{background:var(--panel)}
.ent-item.sel{border-color:var(--c-fan);background:color-mix(in srgb,var(--c-fan) 12%,transparent)}
.ent-item .radio{width:20px;height:20px;border-radius:50%;border:2px solid var(--line-strong);flex:none;position:relative;transition:.15s}
.ent-item.sel .radio{border-color:var(--c-fan)}
.ent-item.sel .radio::after{content:"";position:absolute;inset:3px;border-radius:50%;background:var(--c-fan)}
.ent-item .ei-meta{min-width:0;flex:1}
.ent-item .ei-name{font-size:14.5px;font-weight:500;word-break:break-word}
.ent-item .ei-id{font-family:var(--mono);font-size:11px;color:var(--faint);margin-top:2px;word-break:break-all}
.ent-empty{text-align:center;color:var(--faint);padding:44px 20px;font-size:14px;line-height:1.6}
.modal{max-height:88vh;overflow:auto}
@media (max-width:560px){.wrap{padding:12px 12px 70px}.grid{grid-template-columns:1fr}}
</style>`;

const ICONS = {
  plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>`,
  pluscircle: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></svg>`,
  pencil: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m12 20 9-9-3-3-9 9V20zM15 8l3 3"/></svg>`,
  trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>`,
  dots: `<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>`,
  sw: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M9 18h6M10 21h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.1V17h6v-.2c0-.8.4-1.6 1-2.1A7 7 0 0 0 12 2z"/></svg>`,
  fan: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="1.6"/><path d="M12 10.4c0-3 .4-6.4-1.5-7.4-2.2-1.2-4 1.8-3 4.3.8 2 3 2.8 4.5 3.1zM13.6 12c3 0 6.4.4 7.4-1.5 1.2-2.2-1.8-4-4.3-3-2 .8-2.8 3-3.1 4.5zM12 13.6c0 3-.4 6.4 1.5 7.4 2.2 1.2 4-1.8 3-4.3-.8-2-3-2.8-4.5-3.1zM10.4 12c-3 0-6.4-.4-7.4 1.5-1.2 2.2 1.8 4 4.3 3 2-.8 2.8-3 3.1-4.5z"/></svg>`,
  climate: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2v20M12 6l3-3M12 6 9 3M12 18l3 3M12 18l-3 3M3.6 7l17 10M3.6 17l17-10"/></svg>`,
  remote: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="7" y="2" width="10" height="20" rx="3"/><circle cx="12" cy="6.5" r="1.2"/><path d="M9.5 11h5M9.5 14h5M9.5 17h5"/></svg>`,
  tv: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/></svg>`,
  light: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="10" r="5"/><path d="M9.5 20h5M10.5 17.5h3"/></svg>`,
};
const DEV_ICONS = [
  { key: "fan", label: "Quạt" },
  { key: "climate", label: "Điều hòa" },
  { key: "remote", label: "Remote" },
  { key: "tv", label: "Tivi" },
  { key: "light", label: "Đèn" },
  { key: "sw", label: "Công tắc" },
];
function cardIcon(dev) {
  const ic = dev.icon || (dev.type === "fan" ? "fan" : dev.type === "climate" ? "climate" : "sw");
  return ICONS[ic] || ICONS.sw;
}

class NhaToiPanel extends HTMLElement {
  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (!this._built) return;
    if (first || !this._ready) this._init();
    else if (!this._modalOpen() && !this._dragging) this._refresh();
  }
  set narrow(_n) {}
  set route(_r) {}
  set panel(_p) {}

  connectedCallback() {
    if (this._built) return;
    this._built = true;
    this._rooms = [];
    this._activeRoom = null;
    this._ready = false;
    this._dragging = false;

    this.attachShadow({ mode: "open" });
    this.shadowRoot.innerHTML = STYLE + this._shell();
    this._wire();
    if (this._hass) this._init();
  }

  $(s) {
    return this.shadowRoot.querySelector(s);
  }
  _modalOpen() {
    return !!this.shadowRoot.querySelector(".scrim.show");
  }
  _rid() {
    return Math.random().toString(36).slice(2, 9);
  }

  _shell() {
    return `
    <div class="wrap">
      <div class="topbar">
        <button class="menu" title="Menu">&#9776;</button>
        <div class="brand"><h1>🏠 Nhà của tôi</h1><span class="sub">Bảng điều khiển thiết bị</span></div>
      </div>
      <div class="tabs" id="tabs"></div>
      <div id="roomView"></div>
    </div>
    <div class="scrim" id="roomModal"><div class="modal">
      <h3 id="roomTitle">Thêm phòng</h3>
      <p class="desc">Mỗi phòng là một tab riêng ở trên cùng.</p>
      <div class="field"><label>Tên phòng</label><input id="roomName" placeholder="VD: Phòng khách, Phòng ngủ, Bếp" autocomplete="off"></div>
      <button class="del-link" id="roomDel" style="display:none">Xóa phòng này</button>
      <div class="modal-actions"><button class="btn ghost" data-close>Hủy</button><button class="btn primary" id="roomSave">Lưu</button></div>
    </div></div>
    <div class="scrim" id="devModal"><div class="modal">
      <h3 id="devTitle">Thêm thiết bị</h3>
      <p class="desc">Chọn loại thiết bị để hiển thị đúng nút điều khiển.</p>
      <div class="field"><label>Loại thiết bị</label>
        <div class="type-pick" id="typePick">
          <div class="opt" data-t="switch">${ICONS.sw}Công tắc</div>
          <div class="opt" data-t="fan">${ICONS.remote}Nút/Remote</div>
        </div>
      </div>
      <div class="field"><label>Tên hiển thị</label><input id="devName" placeholder="VD: Đèn trần, Quạt cây, Điều hòa..." autocomplete="off"></div>
      <div class="field" id="iconField" style="display:none"><label>Biểu tượng hiển thị</label><div class="icon-pick" id="iconPick"></div></div>
      <div class="field" id="entityField"><label>Thực thể trong Home Assistant (entity)</label><select id="devEntity"></select><div class="hint" id="devHint"></div></div>
      <div class="field" id="btnField" style="display:none">
        <label>Các nút điều khiển của quạt</label>
        <div class="hint" style="margin:0 0 10px">Mỗi nút = 1 nhãn + 1 thực thể (thường là <b>scene</b>). VD: "Bật", "Tắt", "Đảo gió", "Số 1"... Bấm nút trên thẻ để chạy.</div>
        <div id="btnList"></div>
        <button class="btn tiny ghost" id="btnAdd" type="button">+ Thêm nút</button>
      </div>
      <button class="del-link" id="devDel" style="display:none">Xóa thiết bị này</button>
      <div class="modal-actions"><button class="btn ghost" data-close>Hủy</button><button class="btn primary" id="devSave">Lưu</button></div>
    </div></div>
    <div class="sheet" id="sheet"></div>
    <div class="scrim ent-scrim" id="entPicker"><div class="ent-modal">
      <div class="ent-head"><h3>Chọn thực thể (Tuya)</h3><button class="ent-close" data-close type="button">✕</button></div>
      <input class="ent-search" id="entSearch" placeholder="Tìm theo tên hoặc id..." autocomplete="off">
      <label class="ent-allrow"><input type="checkbox" id="entAll"> Hiện tất cả thực thể (không chỉ Tuya)</label>
      <div class="ent-list" id="entPickerList"></div>
    </div></div>`;
  }

  _wire() {
    this.$(".menu").addEventListener("click", () =>
      this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true }))
    );
    this.shadowRoot.querySelectorAll("[data-close]").forEach((b) =>
      b.addEventListener("click", () => b.closest(".scrim").classList.remove("show"))
    );
    this.shadowRoot.querySelectorAll(".scrim").forEach((s) =>
      s.addEventListener("click", (e) => {
        if (e.target === s) s.classList.remove("show");
      })
    );
    // room modal
    this.$("#roomSave").addEventListener("click", () => this._saveRoom());
    this.$("#roomDel").addEventListener("click", () => this._delRoom());
    // device modal
    this.shadowRoot.querySelectorAll("#typePick .opt").forEach((o) =>
      o.addEventListener("click", () => this._selectType(o.dataset.t))
    );
    this.$("#devSave").addEventListener("click", () => this._saveDev());
    this.$("#btnAdd").addEventListener("click", () => this._addBtnRow());
    this.$("#entSearch").addEventListener("input", () => this._renderEntList());
    this.$("#entAll").addEventListener("change", () => this._renderEntList());
    this.$("#devDel").addEventListener("click", () => this._delDev());
    // close sheet on outside click
    this.shadowRoot.addEventListener("click", (e) => {
      const sh = this.$("#sheet");
      if (sh.classList.contains("show") && !e.composedPath().includes(sh) && !e.target.closest(".kebab"))
        sh.classList.remove("show");
    });
  }

  async _init() {
    if (this._initing) return;
    this._initing = true;
    try {
      const r = await this._hass.connection.sendMessagePromise({ type: "quan_ly_nha/get" });
      this._rooms = (r && r.rooms) || [];
    } catch (e) {
      this._rooms = this._rooms || [];
    }
    this._migrate();
    if (!this._activeRoom || !this._rooms.find((x) => x.id === this._activeRoom))
      this._activeRoom = this._rooms[0] ? this._rooms[0].id : null;
    this._ready = true;
    this._initing = false;
    this._render();
  }

  _migrate() {
    let changed = false;
    this._rooms.forEach((r) => {
      if (r.entities && !r.devices) {
        r.devices = r.entities.map((eid) => ({
          id: this._rid(),
          name: this._friendly(eid),
          type: this._guessType(eid),
          entity: eid,
        }));
        delete r.entities;
        changed = true;
      }
      if (!r.devices) r.devices = [];
      // Quạt nay la nhom nut bam: chuyen du lieu cu (1 entity) sang buttons
      r.devices.forEach((d) => {
        if (d.type === "fan" && !d.buttons) {
          d.buttons = d.entity ? [{ id: this._rid(), label: d.name || "Bật/Tắt", entity: d.entity }] : [];
          delete d.entity;
          changed = true;
        }
      });
    });
    if (changed) this._save();
  }
  _guessType(eid) {
    const d = eid.split(".")[0];
    return d === "fan" ? "fan" : d === "climate" ? "climate" : "switch";
  }

  async _save() {
    try {
      await this._hass.connection.sendMessagePromise({ type: "quan_ly_nha/save", rooms: this._rooms });
    } catch (e) {
      alert("Lỗi lưu cấu hình, thử lại.");
    }
  }

  // ---------- state helpers ----------
  _st(eid) {
    return this._hass.states[eid] || null;
  }
  _friendly(eid) {
    const s = this._st(eid);
    return (s && s.attributes && s.attributes.friendly_name) || eid;
  }
  _isOn(dev) {
    if (dev.type === "fan") return false; // quạt = nhóm nút bấm, không có trạng thái bật/tắt
    const s = this._st(dev.entity);
    if (!s) return false;
    if (dev.type === "climate") return s.state !== "off" && s.state !== "unavailable" && s.state !== "unknown";
    return s.state === "on";
  }
  _fanPct(dev) {
    const s = this._st(dev.entity);
    return s && s.attributes && s.attributes.percentage != null ? Math.round(s.attributes.percentage) : 0;
  }
  _climTarget(dev) {
    const s = this._st(dev.entity);
    return s && s.attributes && s.attributes.temperature != null ? s.attributes.temperature : 24;
  }
  _climCurr(dev) {
    const s = this._st(dev.entity);
    return s && s.attributes ? s.attributes.current_temperature : null;
  }
  _climRange(dev) {
    const a = (this._st(dev.entity) || {}).attributes || {};
    return { min: a.min_temp != null ? a.min_temp : 16, max: a.max_temp != null ? a.max_temp : 30, step: a.target_temp_step || 0.5 };
  }
  _stateLine(dev) {
    if (dev.type === "fan") {
      const n = (dev.buttons || []).length;
      const miss = (dev.buttons || []).filter((b) => !this._st(b.entity)).length;
      return miss ? `${n} nút · ${miss} nút lỗi thực thể` : `${n} nút điều khiển`;
    }
    if (!this._st(dev.entity)) return "không thấy thiết bị";
    const on = this._isOn(dev);
    if (dev.type === "climate") return on ? `Đang chạy · đặt ${this._climTarget(dev)}°C` : "Tắt";
    return on ? "Đang bật" : "Tắt";
  }

  // ---------- control ----------
  _toggle(dev) {
    const s = this._st(dev.entity);
    if (!s) return;
    const on = this._isOn(dev);
    // Điều hòa (nhất là AC hồng ngoại): bắn đúng mã hvac_mode đầy đủ ổn định hơn
    // homeassistant.turn_on/off chung chung -> giống cách HA gốc gửi lệnh.
    if (dev.type === "climate") {
      if (on) {
        this._hass.callService("climate", "set_hvac_mode", { entity_id: dev.entity, hvac_mode: "off" });
      } else {
        const modes = (s.attributes && s.attributes.hvac_modes) || [];
        const onMode = modes.find((m) => m && m !== "off") || "cool";
        this._hass.callService("climate", "set_hvac_mode", { entity_id: dev.entity, hvac_mode: onMode });
      }
      return;
    }
    this._hass.callService("homeassistant", on ? "turn_off" : "turn_on", { entity_id: dev.entity });
  }
  _setFan(dev, pct) {
    this._hass.callService("fan", "set_percentage", { entity_id: dev.entity, percentage: pct });
  }
  _setTemp(dev, t) {
    this._hass.callService("climate", "set_temperature", { entity_id: dev.entity, temperature: t });
  }
  // Bấm 1 nút của quạt: gọi service phù hợp theo domain của thực thể (scene/button/script...)
  _press(entity, btnEl) {
    if (!entity || !this._st(entity)) return;
    const dom = entity.split(".")[0];
    let domain = "homeassistant",
      service = "turn_on";
    if (dom === "scene") (domain = "scene"), (service = "turn_on");
    else if (dom === "button") (domain = "button"), (service = "press");
    else if (dom === "input_button") (domain = "input_button"), (service = "press");
    else if (dom === "script") (domain = "script"), (service = "turn_on");
    else if (dom === "automation") (domain = "automation"), (service = "trigger");
    this._hass.callService(domain, service, { entity_id: entity });
    if (btnEl) {
      btnEl.classList.add("pressed");
      setTimeout(() => btnEl.classList.remove("pressed"), 260);
    }
  }

  // ---------- render ----------
  _room() {
    return this._rooms.find((r) => r.id === this._activeRoom) || null;
  }
  _render() {
    this._renderTabs();
    this._renderRoom();
  }

  _renderTabs() {
    const el = this.$("#tabs");
    el.innerHTML = "";
    this._rooms.forEach((r) => {
      const onC = r.devices.filter((d) => this._isOn(d)).length;
      const t = document.createElement("div");
      t.className = "tab" + (r.id === this._activeRoom ? " active" : "");
      t.innerHTML = `<span>${this._esc(r.name)}</span><span class="count${onC > 0 ? " on" : ""}" data-cnt>${onC}/${r.devices.length}</span>`;
      t.addEventListener("click", () => {
        this._activeRoom = r.id;
        this._render();
      });
      el.appendChild(t);
    });
    const add = document.createElement("div");
    add.className = "tab add";
    add.innerHTML = `<span>+ Thêm phòng</span>`;
    add.addEventListener("click", () => this._openRoom(null));
    el.appendChild(add);
  }

  _renderRoom() {
    const view = this.$("#roomView");
    const room = this._room();
    view.innerHTML = "";
    if (!room) {
      const e = document.createElement("div");
      e.className = "empty";
      e.innerHTML = `<h3>Chưa có phòng nào</h3><p>Tạo phòng đầu tiên để bắt đầu sắp xếp thiết bị.</p><button class="btn primary" id="ea">+ Thêm phòng</button>`;
      view.appendChild(e);
      e.querySelector("#ea").addEventListener("click", () => this._openRoom(null));
      return;
    }
    const head = document.createElement("div");
    head.className = "room-head";
    head.innerHTML = `<h2>${this._esc(room.name)}</h2>
      <span class="meta">${room.devices.filter((d) => this._isOn(d)).length} đang bật · ${room.devices.length} thiết bị</span>
      <button class="btn tiny ghost" id="er">${ICONS.pencil} Sửa phòng</button>
      <button class="btn tiny primary" id="ad">${ICONS.plus} Thêm thiết bị</button>`;
    view.appendChild(head);
    head.querySelector("#er").addEventListener("click", () => this._openRoom(room));
    head.querySelector("#ad").addEventListener("click", () => this._openDev(room, null));

    if (!room.devices.length) {
      const e = document.createElement("div");
      e.className = "empty";
      e.innerHTML = `<h3>Phòng này chưa có thiết bị</h3><p>Thêm công tắc, quạt hoặc điều hòa và gán với thiết bị trong Home Assistant.</p><button class="btn primary" id="ea2">${ICONS.plus} Thêm thiết bị</button>`;
      view.appendChild(e);
      e.querySelector("#ea2").addEventListener("click", () => this._openDev(room, null));
      return;
    }

    const grid = document.createElement("div");
    grid.className = "grid";
    room.devices.forEach((dev) => grid.appendChild(this._card(room, dev)));
    const tile = document.createElement("div");
    tile.className = "card add-tile";
    tile.innerHTML = `${ICONS.pluscircle}<span>Thêm thiết bị</span>`;
    tile.addEventListener("click", () => this._openDev(room, null));
    grid.appendChild(tile);
    view.appendChild(grid);
  }

  _card(room, dev) {
    const on = this._isOn(dev);
    const card = document.createElement("div");
    card.className = `card t-${dev.type}${on ? " on" : ""}`;
    card.dataset.dev = dev.id;
    card.innerHTML = `
      <button class="kebab" title="Tùy chọn">${ICONS.dots}</button>
      <div class="card-top">
        <div class="dev-ic">${cardIcon(dev)}</div>
        <div class="dev-meta">
          <div class="dev-name">${this._esc(dev.name)}</div>
          <div class="dev-ent">${dev.type === "fan" ? "" : this._esc(dev.entity || "")}</div>
          <div class="dev-state" data-state>${this._stateLine(dev)}</div>
        </div>
      </div>
      <div class="card-bottom"></div>`;
    card.querySelector(".kebab").addEventListener("click", (ev) => {
      ev.stopPropagation();
      this._openSheet(ev.currentTarget, room, dev);
    });
    const bottom = card.querySelector(".card-bottom");

    // Quạt = nhóm nút bấm: mỗi nút gọi 1 scene/thực thể (điều khiển IR qua SmartLife scene)
    if (dev.type === "fan") {
      const grid = document.createElement("div");
      grid.className = "btn-grid";
      (dev.buttons || []).forEach((b) => {
        const btn = document.createElement("button");
        btn.className = "rbtn";
        btn.type = "button";
        btn.textContent = b.label;
        const ok = !!this._st(b.entity);
        if (!ok) btn.classList.add("missing");
        btn.title = ok ? b.entity : b.entity + " (không thấy thực thể)";
        btn.addEventListener("click", () => this._press(b.entity, btn));
        grid.appendChild(btn);
      });
      bottom.appendChild(grid);
      return card;
    }

    const tr = document.createElement("div");
    tr.className = "toggle-row";
    tr.innerHTML = `<span class="lbl" data-lbl>${on ? "Bật" : "Tắt"}</span><div class="switch"><div class="knob"></div></div>`;
    tr.querySelector(".switch").addEventListener("click", () => this._toggle(dev));
    bottom.appendChild(tr);

    if (dev.type === "climate") {
      const t = this._climTarget(dev),
        r = this._climRange(dev),
        curr = this._climCurr(dev);
      const p = ((t - r.min) / (r.max - r.min)) * 100;
      const row = document.createElement("div");
      row.className = "slider-row" + (on ? "" : " disabled");
      row.innerHTML = `<div class="slider-head"><span class="k">Nhiệt độ đặt</span><span class="v"><b data-sv>${t}</b>°C</span></div>
        <input type="range" min="${r.min}" max="${r.max}" step="${r.step}" value="${t}" style="--p:${p}%">
        ${curr != null ? `<div class="climate-curr" data-curr>Hiện tại trong phòng: ${curr}°C</div>` : ""}`;
      const inp = row.querySelector("input"),
        vb = row.querySelector("[data-sv]");
      inp.addEventListener("pointerdown", () => (this._dragging = true));
      inp.addEventListener("input", () => {
        vb.textContent = inp.value;
        inp.style.setProperty("--p", ((inp.value - r.min) / (r.max - r.min)) * 100 + "%");
      });
      inp.addEventListener("change", () => {
        this._dragging = false;
        this._setTemp(dev, parseFloat(inp.value));
      });
      bottom.appendChild(row);
    }
    return card;
  }

  // cập nhật nhẹ khi hass đổi (không dựng lại DOM)
  _refresh() {
    const room = this._room();
    if (!room) return;
    // tab counts
    this.$("#tabs")
      .querySelectorAll(".tab")
      .forEach((t, i) => {
        const r = this._rooms[i];
        if (!r) return;
        const cnt = t.querySelector("[data-cnt]");
        if (cnt) {
          const onC = r.devices.filter((d) => this._isOn(d)).length;
          cnt.textContent = `${onC}/${r.devices.length}`;
          cnt.classList.toggle("on", onC > 0);
        }
      });
    // cards
    this.shadowRoot.querySelectorAll(".card[data-dev]").forEach((card) => {
      const dev = room.devices.find((d) => d.id === card.dataset.dev);
      if (!dev) return;
      const on = this._isOn(dev);
      card.classList.toggle("on", on);
      const stEl = card.querySelector("[data-state]");
      if (stEl) stEl.textContent = this._stateLine(dev);
      const lbl = card.querySelector("[data-lbl]");
      if (lbl) lbl.textContent = on ? "Bật" : "Tắt";
      const sliderRow = card.querySelector(".slider-row");
      if (sliderRow) sliderRow.classList.toggle("disabled", !on);
      const inp = card.querySelector("input[type=range]");
      if (inp && this.shadowRoot.activeElement !== inp) {
        if (dev.type === "fan") {
          const pct = this._fanPct(dev);
          inp.value = pct;
          inp.style.setProperty("--p", pct + "%");
          const sv = card.querySelector("[data-sv]");
          if (sv) sv.textContent = pct;
        } else if (dev.type === "climate") {
          const t = this._climTarget(dev),
            r = this._climRange(dev);
          inp.value = t;
          inp.style.setProperty("--p", ((t - r.min) / (r.max - r.min)) * 100 + "%");
          const sv = card.querySelector("[data-sv]");
          if (sv) sv.textContent = t;
          const curr = this._climCurr(dev),
            cu = card.querySelector("[data-curr]");
          if (cu && curr != null) cu.textContent = `Hiện tại trong phòng: ${curr}°C`;
        }
      }
    });
  }

  // ---------- action sheet ----------
  _openSheet(anchor, room, dev) {
    const sh = this.$("#sheet");
    sh.innerHTML = `<button data-a="edit">${ICONS.pencil} Sửa thiết bị</button><button data-a="del" class="danger">${ICONS.trash} Xóa khỏi phòng</button>`;
    const r = anchor.getBoundingClientRect();
    sh.style.top = r.bottom + 6 + "px";
    sh.style.left = Math.max(8, r.right - 160) + "px";
    sh.classList.add("show");
    sh.querySelector('[data-a=edit]').addEventListener("click", () => {
      sh.classList.remove("show");
      this._openDev(room, dev);
    });
    sh.querySelector('[data-a=del]').addEventListener("click", () => {
      sh.classList.remove("show");
      room.devices = room.devices.filter((d) => d.id !== dev.id);
      this._save();
      this._render();
    });
  }

  // ---------- room modal ----------
  _openRoom(room) {
    this._editRoom = room;
    this.$("#roomTitle").textContent = room ? "Sửa phòng" : "Thêm phòng";
    this.$("#roomName").value = room ? room.name : "";
    this.$("#roomDel").style.display = room ? "block" : "none";
    this.$("#roomModal").classList.add("show");
    setTimeout(() => this.$("#roomName").focus(), 50);
  }
  _saveRoom() {
    const name = this.$("#roomName").value.trim();
    if (!name) return;
    if (this._editRoom) this._editRoom.name = name;
    else {
      const r = { id: this._rid(), name, devices: [] };
      this._rooms.push(r);
      this._activeRoom = r.id;
    }
    this._save();
    this._render();
    this.$("#roomModal").classList.remove("show");
  }
  _delRoom() {
    if (!this._editRoom) return;
    if (!confirm(`Xóa phòng "${this._editRoom.name}"?`)) return;
    this._rooms = this._rooms.filter((r) => r.id !== this._editRoom.id);
    if (this._activeRoom === this._editRoom.id) this._activeRoom = this._rooms[0] ? this._rooms[0].id : null;
    this._save();
    this._render();
    this.$("#roomModal").classList.remove("show");
  }

  // ---------- device modal ----------
  _openDev(room, dev) {
    this._devCtx = {
      room,
      dev,
      type: dev ? dev.type : "switch",
      icon: dev && dev.icon ? dev.icon : "fan",
      buttons: dev && dev.buttons ? dev.buttons.map((b) => ({ ...b })) : [],
    };
    this.$("#devTitle").textContent = dev ? "Sửa thiết bị" : "Thêm thiết bị";
    this.$("#devName").value = dev ? dev.name : "";
    this.$("#devDel").style.display = dev ? "block" : "none";
    this._selectType(this._devCtx.type);
    this.$("#devModal").classList.add("show");
    setTimeout(() => this.$("#devName").focus(), 50);
  }
  _selectType(t) {
    this._devCtx.type = t;
    this.shadowRoot.querySelectorAll("#typePick .opt").forEach((o) => o.classList.toggle("sel", o.dataset.t === t));
    const isBtn = t === "fan";
    this.$("#entityField").style.display = isBtn ? "none" : "block";
    this.$("#btnField").style.display = isBtn ? "block" : "none";
    this.$("#iconField").style.display = isBtn ? "block" : "none";
    if (isBtn) {
      this._renderIconPick();
      this._renderBtnRows();
    } else this._fillEntities(t, this._devCtx.dev ? this._devCtx.dev.entity : null);
  }
  _renderIconPick() {
    const el = this.$("#iconPick");
    el.innerHTML = "";
    DEV_ICONS.forEach((ic) => {
      const o = document.createElement("div");
      o.className = "iopt" + (ic.key === this._devCtx.icon ? " sel" : "");
      o.dataset.ic = ic.key;
      o.innerHTML = `${ICONS[ic.key] || ""}<span>${ic.label}</span>`;
      o.addEventListener("click", () => {
        this._devCtx.icon = ic.key;
        el.querySelectorAll(".iopt").forEach((x) => x.classList.toggle("sel", x.dataset.ic === ic.key));
      });
      el.appendChild(o);
    });
  }
  _allEntities() {
    return Object.keys(this._hass.states).sort((a, b) => this._friendly(a).localeCompare(this._friendly(b), "vi"));
  }
  _renderBtnRows() {
    const list = this.$("#btnList");
    list.innerHTML = "";
    if (!this._devCtx.buttons.length) this._devCtx.buttons.push({ id: this._rid(), label: "", entity: "" });
    this._devCtx.buttons.forEach((b) => list.appendChild(this._btnRow(b)));
  }
  _addBtnRow() {
    if (this._devCtx.type !== "fan") return;
    const b = { id: this._rid(), label: "", entity: "" };
    this._devCtx.buttons.push(b);
    this.$("#btnList").appendChild(this._btnRow(b));
  }
  _btnRow(b) {
    const row = document.createElement("div");
    row.className = "brow";
    row.innerHTML = `
      <input class="brow-label" placeholder="Nhãn (VD: Bật, Số 1)" value="${this._esc(b.label || "")}" autocomplete="off">
      <button class="brow-entity ent-choose" type="button"></button>
      <button class="brow-del" type="button" title="Xóa nút">✕</button>`;
    const chooser = row.querySelector(".ent-choose");
    this._setChooserText(chooser, b.entity);
    row.querySelector(".brow-label").addEventListener("input", (e) => (b.label = e.target.value));
    chooser.addEventListener("click", () => this._openEntPicker(b, chooser));
    row.querySelector(".brow-del").addEventListener("click", () => {
      this._devCtx.buttons = this._devCtx.buttons.filter((x) => x.id !== b.id);
      row.remove();
    });
    return row;
  }
  _setChooserText(el, entity) {
    if (entity) {
      el.classList.remove("empty");
      el.innerHTML = `<span class="ec-name">${this._esc(this._friendly(entity))}</span><span class="ec-id">${this._esc(entity)}</span>`;
    } else {
      el.classList.add("empty");
      el.innerHTML = `<span class="ec-name">— Chọn thực thể —</span>`;
    }
  }
  // Chỉ lấy thực thể từ Tuya cloud (platform = 'tuya'); bỏ qua Matter/khác cho gọn
  _tuyaEntities() {
    const reg = this._hass.entities;
    if (!reg || !Object.keys(reg).length) return this._allEntities();
    return Object.keys(this._hass.states)
      .filter((eid) => reg[eid] && reg[eid].platform === "tuya")
      .sort((a, b) => this._friendly(a).localeCompare(this._friendly(b), "vi"));
  }
  _openEntPicker(b, chooserEl) {
    this._entTarget = { b, chooserEl };
    this.$("#entSearch").value = "";
    this.$("#entAll").checked = false;
    this._renderEntList();
    this.$("#entPicker").classList.add("show");
    setTimeout(() => this.$("#entSearch").focus(), 50);
  }
  _renderEntList() {
    const list = this.$("#entPickerList");
    if (!list) return;
    const q = (this.$("#entSearch").value || "").trim().toLowerCase();
    const all = this.$("#entAll").checked;
    let ents = all ? this._allEntities() : this._tuyaEntities();
    if (q) ents = ents.filter((e) => e.toLowerCase().includes(q) || this._friendly(e).toLowerCase().includes(q));
    const cur = this._entTarget ? this._entTarget.b.entity : null;
    list.innerHTML = "";
    if (!ents.length) {
      list.innerHTML = `<div class="ent-empty">Không tìm thấy thực thể${all ? "" : " Tuya"} nào.<br>Thử bật "Hiện tất cả thực thể".</div>`;
      return;
    }
    ents.forEach((eid) => {
      const it = document.createElement("div");
      it.className = "ent-item" + (eid === cur ? " sel" : "");
      it.innerHTML = `<span class="radio"></span><div class="ei-meta"><div class="ei-name">${this._esc(this._friendly(eid))}</div><div class="ei-id">${this._esc(eid)}</div></div>`;
      it.addEventListener("click", () => this._pickEnt(eid));
      list.appendChild(it);
    });
  }
  _pickEnt(eid) {
    if (this._entTarget) {
      this._entTarget.b.entity = eid;
      this._setChooserText(this._entTarget.chooserEl, eid);
    }
    this.$("#entPicker").classList.remove("show");
  }
  _fillEntities(type, selected) {
    const sel = this.$("#devEntity");
    const domains = TYPES[type].domains;
    const ents = Object.keys(this._hass.states)
      .filter((e) => domains.includes(e.split(".")[0]))
      .sort((a, b) => this._friendly(a).localeCompare(this._friendly(b), "vi"));
    sel.innerHTML = "";
    if (!ents.length) {
      sel.innerHTML = `<option value="">— Không có thiết bị loại ${TYPES[type].label} —</option>`;
    } else {
      ents.forEach((e) => {
        const o = document.createElement("option");
        o.value = e;
        o.textContent = `${this._friendly(e)}  (${e})`;
        if (e === selected) o.selected = true;
        sel.appendChild(o);
      });
    }
    this.$("#devHint").textContent = `${ents.length} thiết bị loại "${TYPES[type].label}" trong nhà bạn.`;
    // auto điền tên hiển thị theo entity nếu đang trống (lúc thêm mới)
    if (!this._devCtx.dev && !this.$("#devName").value && sel.value) {
      this.$("#devName").value = this._friendly(sel.value);
    }
    sel.onchange = () => {
      if (!this._devCtx.dev && sel.value) this.$("#devName").value = this._friendly(sel.value);
    };
  }
  _saveDev() {
    const name = this.$("#devName").value.trim();
    const type = this._devCtx.type;
    if (!name) {
      alert("Nhập tên thiết bị.");
      return;
    }
    if (type === "fan") {
      const icon = this._devCtx.icon || "fan";
      const buttons = this._devCtx.buttons
        .map((b) => ({ id: b.id || this._rid(), label: (b.label || "").trim(), entity: b.entity }))
        .filter((b) => b.label && b.entity);
      if (!buttons.length) {
        alert("Thêm ít nhất 1 nút (đủ cả nhãn và thực thể).");
        return;
      }
      if (this._devCtx.dev) {
        Object.assign(this._devCtx.dev, { name, type, icon, buttons });
        delete this._devCtx.dev.entity;
      } else this._devCtx.room.devices.push({ id: this._rid(), name, type, icon, buttons });
    } else {
      const entity = this.$("#devEntity").value;
      if (!entity) {
        alert("Chọn thiết bị.");
        return;
      }
      if (this._devCtx.dev) {
        Object.assign(this._devCtx.dev, { name, type, entity });
        delete this._devCtx.dev.buttons;
      } else this._devCtx.room.devices.push({ id: this._rid(), name, type, entity });
    }
    this._save();
    this._render();
    this.$("#devModal").classList.remove("show");
  }
  _delDev() {
    const { room, dev } = this._devCtx;
    if (!dev) return;
    room.devices = room.devices.filter((d) => d.id !== dev.id);
    this._save();
    this._render();
    this.$("#devModal").classList.remove("show");
  }

  _esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }
}

if (!customElements.get("nha-toi-panel")) {
  customElements.define("nha-toi-panel", NhaToiPanel);
}
console.info(
  "%c NHÀ TÔI %c panel v2 đã nạp ",
  "background:#2563eb;color:#fff;border-radius:4px 0 0 4px;padding:2px 6px",
  "background:#34507d;color:#fff;border-radius:0 4px 4px 0;padding:2px 6px"
);
