// cli/verbs/hub/hint.mjs：什么开关都没给时说的那几句——入口已经并进 deed panel 了。
export const plain = (flags) => !flags.serve && !flags.stop && !flags.restart && !flags.json && flags.port === undefined;

export const hint = () => {
  console.log("入口是 deed panel：登记这个工作区、确认那一格站着，再给 /p/<id>/ 的地址");
  console.log("  deed panel");
  console.log("  hub 这条命令留下进程面：--serve（前台跑）、--port <号>（换号）、--restart、--stop");
};
