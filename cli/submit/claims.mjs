// cli/submit/claims.mjs
// 一条 交付： 里写下的数与期望，和这一刻量到的对不对得上。这份文件只回答这一个问题。
//
// 纯的：读的是条目里那几行字；跑不跑是 verb 的事；比不过就把那句话交回去，由 verb 去拒。

// 交付记录里写着 196/196，而采到的是 195/196：那是抄来的数。
// 只比与总条数同一分母的那些对，逐文件的条数（109/109）不归它管。
// 比不过就返回那句话，由 verb 去拒——这里不印、不置退出码。
export const numbersRefusal = (item, observed) => {
  if (!observed || observed.tests === null) return null;
  const total = observed.pass + "/" + observed.tests;
  const pairs = [...item.claim.matchAll(/(\d+)\s*\/\s*(\d+)/gu)].map((one) => [Number(one[1]), Number(one[2])]);
  // 同一个分母的那一对必须与采到的分子一致：1/2 而报 2/2，说明这数是抄来的。
  for (const [pass, all] of pairs)
    if (all === observed.tests && pass !== observed.pass)
      return (
        item.id + " 的记录写着 " + pass + "/" + all + "，--run 采到的是 " + total +
          "：数字要在你要交的那份字节上跑出来，抄上一轮的数不行"
      );
  // 分母都不同的，也得有一处写着跑出来的那一对：没有就等于这条记录里根本没有这个数。
  if (!pairs.some(([pass, all]) => pass === observed.pass && all === observed.tests))
    return (
      item.id + " 的记录里没有一处写着 --run 跑出来的 " + total + "：数要在你要交的那份字节上跑出来；" +
        "这一条要是只跑了另一件事，就别加 --run，或者把两件都写上"
    );
  return null;
};

// 交付记录里写「这么一跑会看到那个」的，配一行 期望：命令 => 要看到的话，记账前真跑一遍。
// 说得出现象却跑不出来，那条记录就是假的——比事后被人对出来便宜。
// 读的是条目里那几行字，跑不跑是 verb 的事。
// 「要看到的话」整体被一对引号括起来时，引号只是把这句话圈出来，不是要看到的字本身：
// 期望：… => "ok" 与 期望：… => ok 说的是同一件事。里面的引号成对出现时（=> "a" 与 "b"）
// 外层那对才算括起来，其余原样比。
// 「看：某个文件里写着「那句话」」：这一类不用跑命令，打开文件就能核。
// 文档类交付靠它——标题是作者自己起的，等于自证；指着文件里那句话，系统能当场验一遍。
const FILE_SEE = /^\s*看\s*[:：]\s*(\S[^「]*?)\s*(?:里面?|中)\s*(?:写着|有)\s*「(.+?)」\s*$/u;

export const fileChecks = (criteria) =>
  String(criteria ?? "")
    .split(/[；;](?=\s*看\s*[：:])/u)
    .flatMap((part) => {
      const hit = FILE_SEE.exec(part.trim());
      return hit ? [{ path: hit[1].trim(), want: hit[2].trim() }] : [];
    });

const unquote = (text) => {
  for (const [open, close] of [['"', '"'], ["'", "'"], ["「", "」"], ["『", "』"]]) {
    if (text.length > 2 && text.startsWith(open) && text.endsWith(close) && !text.slice(1, -1).includes(open)) {
      return text.slice(1, -1);
    }
  }
  return text;
};

// 一条记录里可以有不止一段期望（用「；」隔开，一段钉一个数）：段与段分开认，
// 不然第二段会被并进第一段的「要看到」里，跑的时候当然跑不出来。
export const expectLines = (text) =>
  String(text ?? "")
    .split(/[；;](?=\s*期望\s*[：:])/u)
    .flatMap((part) => [...part.matchAll(/^\s*期望\s*[:：]\s*(.+?)\s*(?:=>|→)\s*(.+?)\s*$/gmu)])
    .map((one) => ({ command: one[1], want: unquote(one[2]) }));
