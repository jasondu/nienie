// Heat-sealed cellophane. Build from the repository root:
// g++ -O3 -fopenmp -std=c++17 tools/film.cpp -l:libwebp.so.7 -o /tmp/film && /tmp/film
#define main bakeMain
#include "bake.cpp"
#undef main
// A tensioned sheet with a dome over the filling and local buckling where
// excess material is drawn in from the heat seals.
F crease(F x,F y,F x0,F y0,F x1,F y1,F width,F curve,F strength){
 F a=x1-x0,b=y1-y0,u=x-x0,v=y-y0;
 F t=(a*u+b*v)/(a*a+b*b);
 if(t<-.03||t>=1)return 0;
 F d=(b*u-a*v)/sqrt(a*a+b*b)+curve*t*(1.-t)*4;
 F factor=sin(pi*clamp1(.065+t*.94))*(1.-.34*t);
 F q=d/(width*(.26+.9*factor));
 if(abs(q)>3.8)return 0;
 return width*strength*factor*(exp(-q*q)-.32*exp(-sq((q+1.62)*1.24)));
}
F surface(F x,F y){
  F X=abs(x),Y=abs(y);
  F a=sm(.50,1.29,X),b=sm(.42,1.17,Y);
  F r=hypot(x*.93,y*1.08);
  F fade=sm(.58,1.18,r);
  F z=.44*(1-.77*sq(x/1.5)-.71*sq(y/1.38))+.045*cos(2.9*y+.65)*sin(x*4);
  z+=fade*(.031*noise(x,y,3)+.013*noise(x,y,5.5)+.004*noise(x,y,11)+.001*noise(x,y,23));
  z+=.009*noise(x,y,2.4)+.0017*noise(x,y,6.2);
  F l=x<0?-1:1,sign=y<0?-1:1;
  F q=.84+.08*sign-.038*l;
  z+=crease(X,Y,1.38,1.18,.64*q,.69*q,.068,.03*l*sign,.54);
  z+=crease(X,Y,1.17,1.216,.57*q,.39*q,.033,.074*l,.64);
  z+=crease(X,Y,1.31,1.115,.83,.27*q,.056,-.042*sign,-.68);
  z+=crease(X,Y,.986,1.21,.73*q,.76,.037,.029*l,.61);
  z+=crease(X,Y,1.32,.88,.76,.71,.021,.026*sign,-.6);
  z+=crease(X,Y,1.27,.99,1.06,.42,.023,-.02,.68);
  z+=crease(X,Y,.76,1.2,.41+.22*l*sign,.83*q,.027,-.034*sign,.53);
  z+=crease(X,Y,.5+.104*l*sign,1.24,.29+.13*l,.67,.04,.07*sign,-.35);
  z+=crease(x,y,-1.31,.27,-.45,-.69,.054,.17,.56);
  z+=crease(x,y,-1.324,.48,-.94,-.26,.035,.072,-.6);
  z+=crease(x,y,-1.32,-.29,-.67,-.19,.025,.033,.31);
  z+=crease(x,y,1.32,-.43,.56,.47,.041,.107,-.51);
  z+=crease(x,y,1.35,-.09,.74,-.21,.057,.051,.53);
  z+=crease(x,y,1.33,.64,.69,.02,.029,.019,.44);
  z+=crease(x,y,-.024,1.19,-.47,.34,.043,-.104,-.49);
  z+=crease(x,y,-.744,-1.22,-.1,-.72,.048,.08,.37);
  z+=crease(x,y,.065,-1.22,.54,-.41,.037,.087,.48);
  z+=.015*sin(40*x+1.2*cos(8*y)+.49*sin(13*x))*b*b+.008*sin(55*y+.65*sin(11*y)+2.6*x)*a*a;
  z*=1-.41*sm(1.07,1.37,X);z*=1-.33*sm(1.01,1.209,Y);
  return z;
}
struct Layer{
 V col{0,0,0};F al=0;
 void add(V color,F alpha){
  alpha=clamp1(alpha);col=col*(1-alpha)+color*alpha;al+=alpha*(1-al);
 }
};
int main(){
 const int N=1440,H=1536;
 vector<uint8_t> rgba(N*H*4);
 vector<F> z(N*H);
 #pragma omp parallel for
 for(int j=0;j<H;j++)for(int i=0;i<N;i++){
   F x=(i+.5)*3/N-1.5,y=(j+.5)*3.2/H-1.6;
   z[j*N+i]=surface(x,y);
 }
 #pragma omp parallel for
 for(int j=1;j<H-1;j++)for(int i=1;i<N-1;i++){
  F x=(i+.5)*3/N-1.5,y=(j+.5)*3.2/H-1.6;
  int id=j*N+i,k=id*4;
  F X=abs(x),Y=abs(y);
  F xx=X-.012*sin(y*6+x)-.005*cos(y*18-2*x)-.002*cos(y*49+x)+.024*cos(y*1.91);
  F yy=Y+.009*cos(6*x+y)+.004*sin(14*x+3*y)+.002*sin(52*x)+.007*cos(2*x+y);
  F grain=hash2(i,j)-.5;
  F saw=abs(remainder(x+.023*y,.039))*.92;
  F side=1.39-xx,tip=1.357-yy-saw;
  if(side<0||tip<0)continue;
  Layer L;
  V ink{76,71,79},hi{255,255,255},sky{223,249,255},warm{255,250,232};
  F seal=sm(1.16,1.19,yy),fringe=sm(1.275,1.365,xx);
  F edge=max(sm(1.065,1.168,yy),sm(1.172,1.342,xx));
  F fall=sm(.54,1.13,hypot(x,1.14*y));
  F dx=(z[id-1]-z[id+1])*N/6,dy=(z[id-N]-z[id+N])*H/6.4;
  F nx=dx*.78,ny=dy*.74;
  auto strip=[&](F d,F width){return exp(-sq(d/width));};
  F diff=dx*.63+dy*.84;
  F r1=nx+.29+.17*ny,r2=ny+.23-.37*nx;
  F shine=.22*g(r1,r2,.14,.24)+.63*strip(r1,.025)*strip(r2,.19)+.41*strip(r1+.064,.017)*strip(r2,.18);
  shine+=.54*strip(nx-.32-.38*ny,.033)*strip(ny-.12,.236)+.29*strip(ny+.36+.24*nx,.027);
  shine+=.69*strip(ny-.419+.17*nx,.038)*strip(nx-.02,.415);
  F glint=sm(.37,.82,abs(diff)+.3*dx*dx);
  F shadow=strip(.18-diff,.19)*.112*fall+.21*sm(.33,.83,diff);
  F tint=sm(.36,1.35,hypot(x,y));
  L.add(sky,.024+.085*tint);
  L.add(ink,shadow+.135*edge+.055*sm(1.15,1.212,xx));
  L.add(hi,(shine+.44*glint)*(.31+.61*fall));
  L.add(warm,.046*(1-seal)+.29*fringe);
  // Glassy side piping, parallel welds, rippled translucent head seals.
  F fold=xx+.009*sin(9*y+3*x)+.007*sin(21*y+2*x);
  L.add(ink,.27*strip(fold-1.342,.011)+.18*strip(fold-1.297,.02));
  L.add(hi,.69*strip(fold-1.317,.012)+.46*strip(xx-1.363,.009)+.7*strip(fold-1.254,.016)*(.55+.5*sin(y*11+x)));
  L.add(ink,.3*strip(yy-1.176,.009)+.25*strip(yy-1.153,.006));
  L.add(hi,.87*strip(yy-1.165,.007)+.59*strip(yy-1.136,.008));
  if(seal>0){
    F pattern=2*pi*(x+.003*cos(x*11)+.004*sin(y*17+x*5))/.024;
    F groove=pow(.5+.5*cos(pattern),3),dark=pow(.5+.5*sin(pattern),3);
    F grad=.5+.36*sin(20*x+2*y)+.14*sin(42*x+y);
    L.add(warm,seal*(.39+.28*grad));
    L.add(ink,seal*(.09+.14*dark+.083*sin(39*x+y*5)+grain*.11));
    L.add(hi,seal*(.62*groove+.42*strip(yy-1.207,.008)+.18*grad+.22*strip(yy-1.315,.01)));
  }
  L.add(ink,.28*strip(side,.009)+.24*strip(tip,.004));
  L.add(hi,.79*strip(side-.01,.007)+.68*strip(tip-.006,.005));
  V c=L.col*(1/max(.0001,L.al));
  rgba[k]=min(255.,c.x+.4);rgba[k+1]=min(255.,c.y+.4);rgba[k+2]=min(255.,c.z+.4);
  rgba[k+3]=clamp1(L.al)*255+.5;
 }
 uint8_t *buf;size_t len=WebPEncodeRGBA(rgba.data(),N,H,N*4,94,&buf);
 FILE*out=fopen("dist/art/cellophane.webp","wb");fwrite(buf,1,len,out);fclose(out);WebPFree(buf);
 printf("cellophane %zu bytes\n",len);
}
