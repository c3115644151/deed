// cli/submit/run/summary.mjs：一条命令的输出里那几个数，以及跑它时该有的环境。
//
// 记下那条命令跑了什么：形状是「要么一个数，要么 null」——没有条数时写 null，不能省略这个键，
// 省略之后校验读到的是 undefined，交付会被自己的校验拒掉。
export const summary = (text) => {
  const num = (name) => {
    const hit = new RegExp("(?:^# " + name + " |\u2139 " + name + " )(\\d+)", "mu").exec(text);
    return hit ? Number(hit[1]) : null;
  };
  return { tests: num("tests"), pass: num("pass"), fail: num("fail") };
};

// 自己是在测试进程里被调起来的（node --test 会给子进程设 NODE_TEST_CONTEXT）：
// 把那个变量带进被测命令，它的总结行会换成另一种格式，条数就采不到。
export const cleanEnv = () => {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return env;
};