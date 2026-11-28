// cli/review/refusal.mjs
// 一句拒绝怎么交回去。判定函数遇到不合法的结论就抛这个哨兵；出口把它收成
// { refusal }，由 verb 印那一行、置退出码。先后与文案仍是原来的那一句。
//
// 纯的：不读盘、不写盘、不印话。

class Refused {
  constructor(message) {
    this.message = message;
  }
}

export const refuse = (message) => {
  throw new Refused(message);
};

// 判定里用 refuse 打断，出口统一收成一句：调用方只需要问"有没有拒绝"。
export const decided = (fn) => {
  try {
    return fn();
  } catch (err) {
    if (err instanceof Refused) return { refusal: err.message };
    throw err;
  }
};
