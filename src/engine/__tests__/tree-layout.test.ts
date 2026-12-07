import { describe, expect, it } from 'vitest';
import { analyzeCode, simulate } from '../index';
import TREE_LAYOUT from '../../../tests/fixtures/tree-layout.cpp?raw';

/** 用户反馈的二叉树重排程序：匿名 namespace + vector<struct> + 显式模板实参 */

describe('二叉树重排程序：静态分析', () => {
  it('匿名 namespace 的右花括号不再被当成多余括号', () => {
    const result = analyzeCode(TREE_LAYOUT, { filename: 'tree-layout.cpp' });
    expect(result.ok).toBe(true);
    expect(result.diagnostics).toEqual([]);
    expect(result.classes.map((cls) => cls.name)).toEqual(['Choice', 'Slice']);
    expect(result.functions.map((fn) => fn.name)).toEqual(['ceil_div2', 'emit_subtree', 'main']);
    expect(result.functions.every((fn) => fn.interpreterSupported)).toBe(true);
    expect(result.outline.label).toBe('程序');
  });

  it('extern "C" 代码块也能正确闭合', () => {
    const code = `
extern "C" {
int one() { return 1; }
}
int main() { cout << one() << endl; }
`;
    const result = analyzeCode(code, { filename: 'extern.cpp' });
    expect(result.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
    expect(simulate(code).output).toBe('1\n');
  });
});

describe('二叉树重排程序：单步执行', () => {
  const cases: Array<[string, string]> = [
    ['2\n2 0\n0 0\n', '1 2\n2 1\n'],
    ['3\n2 3\n0 0\n0 0\n', '1 3 2\n3 1 2\n'],
    ['5\n2 3\n4 5\n0 0\n0 0\n0 0\n', '2 5 1 3 4\n5 2 1 3 4\n'],
    ['2\n0 2\n0 0\n', 'impossible\n'],
  ];

  for (const [stdin, expected] of cases) {
    it(`输入 ${JSON.stringify(stdin)} 与 g++ 输出一致`, () => {
      const result = simulate(TREE_LAYOUT, { stdin });
      expect(result.supported).toBe(true);
      expect(result.error).toBeUndefined();
      expect(result.truncated).toBe(false);
      expect(result.output).toBe(expected);
    });
  }
});
