// phrase/brief: 讨论阶段该落一格了，说成人话。
export const brief = () => ({
  who: "agent",
  what: "把这一轮定下来的说成一格",
  // 下一步那两行是 "下一步 · who · what：text" 加 command 照抄一行；
  // 没有 command 时 init 会印一个 undefined 给第一次用的人看（实测过）。
  command: 'deed decide "已经定下来的一句" --why "凭什么" --counter "反例"',
  text:
    'deed decide "已经定下来的一句" --why "凭什么" --counter "反例"（还没定下来就 deed decide "问题" --open --stuck "卡在哪"）；' +
    "deed brief 看现在定到哪了",
});
