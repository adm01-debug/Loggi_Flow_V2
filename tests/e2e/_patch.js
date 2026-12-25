(() => {
  window.__darkLog = [];
  const d = Object.getOwnPropertyDescriptor(Element.prototype, "className");
  Object.defineProperty(Element.prototype, "className", {
    get() { return d.get.call(this); },
    set(v) {
      if (this === document.documentElement && window.__darkLog.length < 40) {
        window.__darkLog.push({ op: "set", valor: v, pilha: new Error().stack.split("\n").slice(1, 7).join(" <- ") });
      }
      return d.set.call(this, v);
    },
    configurable: true,
  });
  const remover = DOMTokenList.prototype.remove;
  DOMTokenList.prototype.remove = function (...args) {
    if (this === document.documentElement.classList && window.__darkLog.length < 40) {
      window.__darkLog.push({ op: "remove", args, pilha: new Error().stack.split("\n").slice(1, 7).join(" <- ") });
    }
    return remover.apply(this, args);
  };
  const adicionar = DOMTokenList.prototype.add;
  DOMTokenList.prototype.add = function (...args) {
    if (this === document.documentElement.classList && window.__darkLog.length < 40) {
      window.__darkLog.push({ op: "add", args, pilha: new Error().stack.split("\n").slice(1, 7).join(" <- ") });
    }
    return adicionar.apply(this, args);
  };
})();
