// replay/reducers/mechanism: 机制状态只由机制事件推出来。纯的，不读盘。
const STATES = { install: "off", enable: "on", disable: "off", uninstall: "off", migrate: null };

export const HANDLERS = {
  "mechanism.change": (doc, ev) => {
    if (!doc.mechanisms) doc.mechanisms = {};
    const before = doc.mechanisms[ev.id] ?? { state: "off", installed: true, version: 1, at: null, by: null };
    doc.mechanisms[ev.id] = {
      ...before,
      installed: ev.action === "uninstall" ? false : true,
      state: STATES[ev.action] ?? before.state,
      version: ev.version,
      at: ev.at,
      by: ev.by,
    };
  },
};
