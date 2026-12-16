import { describe, expect, it } from 'vitest';
import { analyzeCode, simulate } from '../index';
import { samples } from '../../data';
import CIRCULAR_QUEUE from '../../../tests/fixtures/circular-queue.cpp?raw';

const run = (code: string) => simulate(code);

describe('simulate：C++ 类对象', () => {
  it('构造、成员函数、析构都按顺序执行', () => {
    const r = run(`
#include <iostream>
class Counter {
  int n;
public:
  Counter(int start) { n = start; }
  ~Counter() { std::cout << "bye " << n << std::endl; }
  void inc() { n += 1; }
  int value() const { return n; }
};
int main() {
  Counter c(3);
  c.inc();
  std::cout << c.value() << std::endl;
  return 0;
}
`);
    expect(r.ok).toBe(true);
    expect(r.output).toBe('4\nbye 4\n');
  });

  it('构造初始化列表生效', () => {
    const r = run(`
#include <iostream>
class Point {
  int x;
  int y;
public:
  Point(int a, int b) : x(a), y(b) {}
  int getX() const { return x; }
  int getY() const { return y; }
};
int main() {
  Point p(3, 4);
  std::cout << p.getX() + p.getY() << std::endl;
  return 0;
}
`);
    expect(r.ok).toBe(true);
    expect(r.output).toBe('7\n');
  });

  it('成员运算符 += 与 == 可用', () => {
    const r = run(`
#include <iostream>
class P {
public:
  int x;
  P(int v) : x(v) {}
  P& operator+=(const P& o) { x += o.x; return *this; }
  bool operator==(const P& o) const { return x == o.x; }
};
int main() {
  P a(2);
  P b(3);
  a += b;
  std::cout << a.x << std::endl;
  std::cout << (a == b) << std::endl;
  return 0;
}
`);
    expect(r.ok).toBe(true);
    expect(r.output).toBe('5\n0\n');
  });

  it('非成员 operator+ 与 operator<< 支持链式输出', () => {
    const r = run(`
#include <iostream>
class P {
public:
  int x;
  P(int v) : x(v) {}
  friend P operator+(const P& a, const P& b);
  friend std::ostream& operator<<(std::ostream& os, const P& p);
};
P operator+(const P& a, const P& b) { return P(a.x + b.x); }
std::ostream& operator<<(std::ostream& os, const P& p) { os << "P(" << p.x << ")"; return os; }
int main() {
  P a(1);
  P b(2);
  P c = a + b;
  std::cout << c << std::endl;
  return 0;
}
`);
    expect(r.ok).toBe(true);
    expect(r.output).toBe('P(3)\n');
  });

  it('引用参数按引用绑定，能修改调用方对象', () => {
    const r = run(`
#include <iostream>
class Box { public: int v; Box(int x) : v(x) {} };
void bump(Box& b) { b.v += 10; }
int main() {
  Box b(5);
  bump(b);
  std::cout << b.v << std::endl;
  return 0;
}
`);
    expect(r.ok).toBe(true);
    expect(r.output).toBe('15\n');
  });

  it('char 缓冲区：new/delete、下标写入与自定义输出', () => {
    const r = run(`
#include <iostream>
#include <cstring>
class Buf {
  char* s;
  int len;
public:
  Buf(const char* src) {
    len = strlen(src);
    s = new char[len + 1];
    for (int i = 0; i < len; i++) s[i] = src[i];
    s[len] = '\\0';
  }
  void fill(char c) { for (int i = 0; i < len; i++) s[i] = c; }
  friend std::ostream& operator<<(std::ostream& os, const Buf& b);
};
std::ostream& operator<<(std::ostream& os, const Buf& b) {
  for (int i = 0; i < b.len; i++) os << b.s[i];
  return os;
}
int main() {
  Buf b("abc");
  std::cout << b << std::endl;
  b.fill('x');
  std::cout << b << std::endl;
  return 0;
}
`);
    expect(r.ok).toBe(true);
    expect(r.output).toBe('abc\nxxx\n');
  });

  it('重载解析优先匹配实参类型（字符串 vs size_t）', () => {
    const r = run(`
#include <iostream>
class Tag {
public:
  int kind;
  Tag(size_t v) { kind = 1; }
  Tag(const char* s) { kind = 2; }
};
int main() {
  Tag a(7);
  Tag b("text");
  std::cout << a.kind << b.kind << std::endl;
  return 0;
}
`);
    expect(r.ok).toBe(true);
    expect(r.output).toBe('12\n');
  });

  it('类内声明带默认参数、类外定义时，无参构造也能执行', () => {
    const r = run(`
#include <iostream>
class Acc {
  int n;
public:
  Acc(int start = 7);
  int get() { return n; }
};
Acc::Acc(int start) { n = start; }
int main() {
  Acc a;
  Acc b(3);
  std::cout << a.get() << b.get() << std::endl;
  return 0;
}
`);
    expect(r.ok).toBe(true);
    expect(r.output).toBe('73\n');
  });

  it('赋值运算符做深拷贝：右侧对象析构后左侧仍可用', () => {
    const r = run(`
#include <iostream>
#include <cstring>
class Str {
  char* s;
  int len;
public:
  Str(const char* src) {
    len = strlen(src);
    s = new char[len + 1];
    memcpy(s, src, len + 1);
  }
  Str(const Str& o) {
    len = o.len;
    s = new char[len + 1];
    memcpy(s, o.s, len + 1);
  }
  Str& operator=(const Str& o) {
    if (this != &o) {
      delete[] s;
      len = o.len;
      s = new char[len + 1];
      memcpy(s, o.s, len + 1);
    }
    return *this;
  }
  ~Str() { delete[] s; }
  friend std::ostream& operator<<(std::ostream& os, const Str& v);
};
std::ostream& operator<<(std::ostream& os, const Str& v) {
  for (int i = 0; i < v.len; i++) os << v.s[i];
  return os;
}
Str make() {
  Str local("inner");
  return local;
}
int main() {
  Str a("outer");
  a = make();
  std::cout << a << std::endl;
  return 0;
}
`);
    expect(r.ok).toBe(true);
    expect(r.output).toBe('inner\n');
  });

  it('表达式临时对象在语句结束析构，不产生假泄漏', () => {
    const r = run(`
#include <iostream>
class T {
public:
  int v;
  T(int x) : v(x) {}
  ~T() { std::cout << "~" << v; }
  friend T operator+(const T& a, const T& b);
  friend std::ostream& operator<<(std::ostream& os, const T& t);
};
T operator+(const T& a, const T& b) { return T(a.v + b.v); }
std::ostream& operator<<(std::ostream& os, const T& t) { os << t.v; return os; }
int main() {
  T a(1);
  T b(2);
  std::cout << (a + b) << std::endl;
  return 0;
}
`);
    expect(r.ok).toBe(true);
    // 临时 T(3) 在输出语句之后才析构
    expect(r.output).toBe('3\n~3~2~1');
    expect(r.heapIssues ?? []).toHaveLength(0);
  });

  it('BigInt 完整示例端到端跑通（加减乘与拷贝构造）', () => {
    const sample = samples.find((item) => item.id === 'cpp-bigint');
    expect(sample).toBeTruthy();
    const r = simulate(sample?.code ?? '');
    expect(r.ok, r.error?.message).toBe(true);
    expect(r.truncated).toBe(false);
    const lines = r.output.trim().split('\n');
    expect(lines).toEqual([
      '9999999999+1 = 10000000000',
      '2100000000+2100000000 = 4200000000',
      '99*99 = 9801',
      '99*0 = 0',
      '9999999999*9999999999 = 99999999980000000001',
    ]);
    expect(r.heapIssues ?? []).toHaveLength(0);
  });
});

describe('simulate：成员函数返回对象 / 类作用域常量 / 指针自增', () => {
  it('局部对象声明 B r(5) 在方法体里不会被当成函数声明', () => {
    const r = run(`
#include <iostream>
using namespace std;
class B {
  int v;
public:
  B(int x) { v = x; }
  B(const B& o) { v = o.v; }
  int get() { return v; }
  B makeLocal() { B r(5); return r; }
  B makeFromParam(int n) { B r(n); return r; }
};
int main() {
  B x(1);
  cout << x.makeLocal().get() << " " << x.makeFromParam(7).get() << endl;
  return 0;
}`);
    expect(r.output).toBe('5 7\n');
  });

  it('B z = x.make(7); 真的执行这次调用，而不是变成 B z(7)', () => {
    const r = run(`
#include <iostream>
using namespace std;
class B {
  int v;
public:
  B(int x) { v = x; }
  B(const B& o) { v = o.v; }
  int get() { return v; }
  B make(int n) { B r(n * 2); return r; }
};
int main() {
  B x(1);
  B z = x.make(7);
  cout << z.get() << endl;
  return 0;
}`);
    expect(r.output).toBe('14\n');
  });

  it('类作用域枚举常量 BigInt::NEGATIVE 可以取用', () => {
    const r = run(`
#include <iostream>
using namespace std;
class Num {
public:
  enum Sign { NEGATIVE = -1, ZERO = 0, POSITIVE = 1 };
  Sign sign;
  Num(int s) { sign = s > 0 ? POSITIVE : (s < 0 ? NEGATIVE : ZERO); }
};
ostream& operator<<(ostream& os, const Num& n) {
  if (n.sign == Num::NEGATIVE) os << "neg";
  else if (n.sign == Num::ZERO) os << "zero";
  else os << "pos";
  return os;
}
int main() {
  Num a(-3), b(0), c(4);
  cout << a << " " << b << " " << c << endl;
  return 0;
}`);
    expect(r.output).toBe('neg zero pos\n');
  });

  it('const char* 可以 ++p，偏移后的 strlen / 下标同步生效', () => {
    const r = run(`
#include <iostream>
#include <cstring>
using namespace std;
int main() {
  const char* str = "-12345";
  const char* p = str;
  if (*p == '-' || *p == '+') { ++p; }
  cout << strlen(p) << " " << *p << " " << p[4] << endl;
  return 0;
}`);
    expect(r.output).toBe('5 1 5\n');
  });
});

describe('simulate：成员指针的链式箭头访问', () => {
  const HAR_PROGRAM = (assign: string, output: string): string => `
#include <iostream>
using namespace std;
class HAR {
public:
  int x, y;
  HAR* p;
};
int main() {
  HAR* h[2];
  h[0] = new HAR;
  h[1] = new HAR;
  h[0]->x = 1;
  h[0]->y = 2;
  h[1]->x = 3;
  h[1]->y = 4;
  ${assign}
  cout << ${output} << endl;
  delete h[0];
  delete h[1];
  return 0;
}`;

  it('h[0]->p = h[1] 后 h[0]->p->x 能读到 3', () => {
    const r = run(HAR_PROGRAM('h[0]->p = h[1];', '(h[0]->p)->x'));
    expect(r.ok, r.error?.message).toBe(true);
    expect(r.output).toBe('3\n');
  });

  it('把 &h[1] 赋给 HAR* 字段时给出类型诊断，而不是含糊的「暂不支持读取」', () => {
    const r = run(HAR_PROGRAM('h[0]->p = &h[1];', '(h[0]->p)->x'));
    expect(r.ok).toBe(false);
    expect(r.error?.message).toContain('HAR**');
    expect(r.error?.message).toContain('请去掉 &');
    expect(r.error?.message).not.toContain('暂不支持读取');
  });

  it('void* 字段可以接收指向指针的地址（合法隐式转换，不误报）', () => {
    const r = run(`
#include <iostream>
struct Bag { void* slot; };
int main() {
  Bag b;
  int x = 7;
  int* p = &x;
  b.slot = &p;
  std::cout << "ok" << std::endl;
  return 0;
}`);
    expect(r.ok, r.error?.message).toBe(true);
    expect(r.output).toBe('ok\n');
  });
});

describe('simulate：new 出来的指针数组', () => {
  const FULL = (cout: string, cleanup: string): string => `
#include <iostream>
class HAR {
public:
  int x, y;
  HAR* p;
};
int main() {
  HAR** h = new HAR*[2];
  for (int i = 0; i < 2; ++i) {
    h[i] = new HAR;
  }
  h[0]->x = 1;
  h[0]->y = 2;
  h[1]->x = 3;
  h[1]->y = 4;
  h[0]->p = h[1];
  h[1]->p = h[0];
  std::cout << ${cout} << std::endl;
  ${cleanup}
  return 0;
}`;

  it('HAR** h = new HAR*[2] 可以逐项 new 后再链式 -> 访问', () => {
    const r = run(FULL('(h[0]->p)->x << " " << (h[1]->p)->y', 'delete h[0];\n  delete h[1];'));
    expect(r.ok, r.error?.message).toBe(true);
    expect(r.output).toBe('3 2\n');
  });

  it('delete[] 释放指针数组本身', () => {
    const r = run(FULL('h[0]->x', 'delete h[0];\n  delete h[1];\n  delete[] h;'));
    expect(r.ok, r.error?.message).toBe(true);
    expect(r.output).toBe('1\n');
  });

  it('不再对 new HAR*[2] 误报「这里需要 {」', () => {
    const a = analyzeCode(FULL('h[0]->x', 'delete h[0];\n  delete h[1];\n  delete[] h;'));
    expect(a.diagnostics.filter((d) => d.severity === 'error')).toHaveLength(0);
  });
});

describe('simulate：C 风格链表（malloc + 二级指针形参）', () => {
  const LIST_CODE = `#include <stdio.h>
#include <stdlib.h>
struct node {
  int x;
  struct node *next;
};
struct node *loop(struct node *head, int dir) {
  struct node *p1, *p2;
  p1 = head;
  if (p1 == NULL || p1->next == NULL) return head;
  if (dir >= 0) {
    while (p1->next != NULL) { p2 = p1; p1 = p1->next; }
    p2->next = NULL;
    p1->next = head;
    head = p1;
  } else {
    p1 = head;
    head = head->next;
    p2 = head;
    while (p2->next != NULL) { p2 = p2->next; }
    p2->next = p1;
    p1->next = NULL;
  }
  return head;
}
struct node* createNode(int value) {
  struct node* p = (struct node*)malloc(sizeof(struct node));
  if (p == NULL) { printf("alloc failed\\n"); exit(1); }
  p->x = value;
  p->next = NULL;
  return p;
}
void appendNode(struct node** head, int value) {
  struct node* p = createNode(value);
  if (*head == NULL) { *head = p; return; }
  struct node* temp = *head;
  while (temp->next != NULL) temp = temp->next;
  temp->next = p;
}
void printList(struct node* head) {
  printf("head->");
  while (head != NULL) {
    printf("%d", head->x);
    if (head->next != NULL) printf("->");
    head = head->next;
  }
  printf("\\n");
}
void freeList(struct node* head) {
  while (head != NULL) { struct node* t = head; head = head->next; free(t); }
}
int main() {
  struct node* head = NULL;
  appendNode(&head, 1);
  appendNode(&head, 3);
  appendNode(&head, 5);
  appendNode(&head, 4);
  printList(head);
  head = loop(head, 1);
  printList(head);
  head = loop(head, -1);
  printList(head);
  head = loop(head, -1);
  printList(head);
  freeList(head);
  return 0;
}`;

  it('struct node *loop(...) 不再误判为类型定义', () => {
    const a = analyzeCode(LIST_CODE);
    expect(a.diagnostics.filter((d) => d.severity === 'error')).toHaveLength(0);
  });

  it('循环右移 / 左移输出正确且无内存泄漏', () => {
    const r = run(LIST_CODE);
    expect(r.ok, r.error?.message).toBe(true);
    expect(r.output).toBe(
      'head->1->3->5->4\nhead->4->1->3->5\nhead->1->3->5->4\nhead->3->5->4->1\n',
    );
    expect(r.heapIssues).toHaveLength(0);
  });

  it('exit(1) 立即结束程序，保留此前输出', () => {
    const r = run(`
#include <stdio.h>
#include <stdlib.h>
int main() {
  printf("before\\n");
  exit(3);
  printf("after\\n");
  return 0;
}
`);
    expect(r.ok, r.error?.message).toBe(true);
    expect(r.output).toBe('before\n');
    expect(r.interpreterNote).toContain('退出码 3');
    expect(r.steps.at(-1)?.description).toContain('exit');
  });
});

describe('simulate：静态成员与动态类型转换', () => {
  const POLY_CODE = `#include <iostream>
#include <typeinfo>
using namespace std;
class Character {
public:
  static int total_count;
  Character() { total_count++; }
  virtual ~Character() { cout << "C-" << endl; }
  virtual void attack() { cout << "base" << endl; }
};
int Character::total_count = 0;
class Warrior : public Character {
public:
  virtual ~Warrior() { cout << "W-" << endl; }
  void attack() override { cout << "warrior" << endl; }
  virtual void ultimate() { cout << "w-ult" << endl; }
};
class SwordMaster : public Warrior {
public:
  ~SwordMaster() { cout << "S-" << endl; }
  void attack() override { cout << "sword" << endl; }
  void ultimate() override { cout << "s-ult" << endl; }
};
class Berserker : public Warrior {
public:
  ~Berserker() { cout << "B-" << endl; }
  void attack() override { cout << "berserk" << endl; }
};
int main() {
  SwordMaster sm;
  Berserker bs;
  Character* p1 = &sm;
  Character* p2 = &bs;
  p1->attack();
  p2->attack();
  static_cast<SwordMaster*>(p1)->ultimate();
  try {
    SwordMaster& r = dynamic_cast<SwordMaster&>(*p2);
    cout << r.attack() << endl;
  } catch (const bad_cast&) {
    cout << "bad_cast" << endl;
  }
  cout << Character::total_count << endl;
  return 0;
}`;

  it('类外定义的静态成员、隐式基类构造与 dynamic_cast 全部按 C++ 语义执行', () => {
    const r = run(POLY_CODE);
    expect(r.ok, r.error?.message).toBe(true);
    expect(r.output).toBe(
      'sword\nberserk\ns-ult\nbad_cast\n2\nB-\nW-\nC-\nS-\nW-\nC-\n',
    );
  });

  it('dynamic_cast<T*>(p) 失败返回空指针，成功返回原指针', () => {
    const r = run(`
#include <iostream>
using namespace std;
struct A { virtual ~A() {} };
struct B : A {};
struct C : A {};
int main() {
  B b;
  A* p = &b;
  cout << (dynamic_cast<B*>(p) != nullptr ? "ok" : "no") << " "
       << (dynamic_cast<C*>(p) == nullptr ? "null" : "bad") << endl;
  return 0;
}
`);
    expect(r.ok, r.error?.message).toBe(true);
    expect(r.output).toBe('ok null\n');
  });

  it('普通类的 static const 整数常量决定成员数组长度', () => {
    const analysis = analyzeCode(CIRCULAR_QUEUE, { filename: 'circular-queue.cpp' });
    expect(analysis.diagnostics).toEqual([]);
    expect(analysis.functions.every((fn) => fn.interpreterSupported)).toBe(true);
    const r = run(CIRCULAR_QUEUE);
    expect(r.ok, r.error?.message).toBe(true);
    expect(r.error).toBeUndefined();
    expect(r.output).toBe('10 20 30 40 50 | empty=1\n60 70\n');
  });
});
