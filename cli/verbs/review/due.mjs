// cli/verbs/review/due.mjs：宿主插件问这一句——只读，一行 JSON。没有活时印 {"kind":null}。
export default function due(plan) {
  console.log(JSON.stringify(plan.answer));
}
