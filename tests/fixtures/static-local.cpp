#include <iostream>
int fun(int n){
static int sum=0;
sum+=n;
return sum; }
int main(){
for(int i=0;i<3;i++)
std::cout<<fun(1)<<' ';
std::cout<<"| ";
static int s2=0;
for(int i=1;i<=3;i++){
s2+=i;
std::cout<<s2<<' ';
}
std::cout<<"\n";
return 0;
}
