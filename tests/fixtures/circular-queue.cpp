#include <iostream>
using namespace std;
class CircularQueue {
static const int CAP = 6;              // 最多存 CAP-1 = 5 个元素
int d[CAP], head, tail;
public:
CircularQueue() : head(0), tail(0) {}
bool empty() const { return head == tail; }                 // 队空：头尾重合
bool full()  const { return (tail + 1) % CAP == head; }     // 队满：tail 再走一步会撞上 head
void push(int x) {
if (full()) { return; }             // 队满：拒绝写入
d[tail] = x;
tail = (tail + 1) % CAP;            // 到末尾绕回 0
}
int pop() {
if (empty()) { return -1; }         // 队空
int x = d[head];
head = (head + 1) % CAP;            // 到末尾绕回 0
return x;
}
};
int main() {
CircularQueue q;
for (int i = 1; i <= 6; i++) q.push(i * 10);   // 第 6 个（60）被 full() 拒绝
while (!q.empty()) cout << q.pop() << " ";    // 10 20 30 40 50
cout << "| empty=" << (q.empty() ? 1 : 0) << endl;
q.push(60); q.push(70);                       // 绕回数组前端继续使用
cout << q.pop() << " " << q.pop() << endl;    // 60 70
return 0;
}
