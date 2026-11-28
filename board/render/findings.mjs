// findings: 审查者点了哪几条——每条折成一行，标题与正文分开，点开看依据。
// 段卡与结论卡都要用它。

import { esc } from "./parts.mjs";

export function findingList(findings) {
  return findings
    .map((one, index) => {
      const hard = one.slice(0, 70).search(/[：。；]/);
      const soft = hard > 4 ? -1 : one.slice(0, 70).search(/[，,]/);
      const stop = hard > 4 ? hard : soft;
      const split = stop > 4;
      const head = split ? one.slice(0, stop) : one.slice(0, 34);
      const rest = split ? one.slice(stop + 1) : one.slice(34);
      const named = head.match(/^(T\d+)\s*·\s*([\s\S]*)$/);
      const id = named ? named[1] : null;
      const title = named ? named[2] : head;
      return (
        '<details class="fd"><summary>' +
        (id ? '<span class="fid">' + esc(id) + "</span>" : "") +
        '<span class="ftitle">' + esc(title) + "</span>" +
        '<span class="fx">' + String(index + 1).padStart(2, "0") + "</span></summary>" +
        '<p class="fbody">' + esc(rest) + "</p></details>"
      );
    })
    .join("");
}
