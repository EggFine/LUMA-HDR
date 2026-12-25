// Offline renderer for the original silent motion test. No textures or input media.
// Build with cl /O2 /fp:fast /EHsc /std:c++20 or c++ -O3 -std=c++20.
// "lights sample" writes 3 individual frames. Default output is 360 YUV420P10LE frames.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <cstdlib>
#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#endif

constexpr int W=3840,H=2160,N=W*H;
constexpr float TAU=6.2831853f;
struct RGB {
    float r,g,b;
    RGB operator*(float f) const {return {r*f,g*f,b*f};}
    RGB operator+(RGB c) const {return {r+c.r,g+c.g,b+c.b};}
    void add(RGB c){r+=c.r;g+=c.g;b+=c.b;}
};
RGB *buf;
uint16_t *out;
float sq(float a){return a*a;}
float sat(float a){return std::clamp(a,0.f,1.f);}
float smooth(float a){a=sat(a);return a*a*(3-2*a);}
unsigned state=127;
float random01(){state=state*1664525u+1013904223u;return float(state>>8)/16777216;}
float spread(){return random01()+random01()+random01()-1.5f;}
RGB mix(RGB a,RGB b,float x){return a*(1-x)+b*x;}
// Draw a point spread function in display-linear light with subpixel positioning.
void point(float x,float y,float rx,float ry,RGB c) {
    x+=W/2; y+=H/2;
    int a=std::max(0,int(x-rx)),b=std::min(W-1,int(x+rx));
    int e=std::max(0,int(y-ry)),f=std::min(H-1,int(y+ry));
    if(a>b||e>f) return;
    float s=1/(rx*rx),t=1/(ry*ry);
    for(int i=e;i<=f;i++){
        auto line=&buf[i*W];
        float v=1-sq(i-y)*t;
        for(int j=a;j<=b;j++){
            float k=std::max(0.f,v-sq(j-x)*s);
            line[j].add(c*(k*k));
        }
    }
}
void sparkle(float x,float y,float r,RGB c){
    point(x,y,r,r,c);
    if(r>2){point(x,y,r*5,r*5,c*.027f);}
    if(r>6){
        point(x,y,r*16,r*16,c*.0035f);
        point(x,y,r*11,1.7f,c*.12f);
        point(x,y,1.7f,r*7,c*.085f);
    }
}

void dunes(float t){
    // A raking light sweeps over layers of suspended gold dust.
    for(int i=0;i<365000;i++){
        float x=random01()*2.6f-1.3f,z=random01(),scatter=spread(),rnd=random01();
        x+=.11f*(t-.5f)*(.5f+z);
        float h=sinf(x*4+z*5+t*1.5f)*.8f+cosf(x*6-z*9-t*2)*.32f+sinf(z*12+x*1.8f+t)*.65f;
        float dist=std::abs(z-.49f-.11f*cosf(t*5+x*3));
        float y=(z-.5f)*1.1f+h*.156f+.015f*scatter;
        float k=std::max(.04f,.7f+.48f*cosf(5*x-z*7-t*3)+.34f*sinf(x*9+z*31));
        float r=1.7f+rnd+20*dist*dist;
        RGB c=mix({1,.18f,.018f},{1,.76f,.34f},sq(rnd));
        float l=(.03f+std::pow(rnd,13.f))*k*(.72f+.28f*sinf(x*302+z*83+t*17));
        point(x*1860,y*1550,r,r,c*(1020*l/(r*r)));
        if(i%7==0)point(x*1860,y*1550,20,20,c*(.72f*l));
    }
    for(int i=0;i<2800;i++){
        float x=random01()*4300-2150,y=spread()*1100,phase=random01()*TAU;
        float a=sq(.5f+.5f*cosf(t*8+phase)),r=1.1f+10.f*std::pow(random01(),7.f);
        sparkle(x+110*t,y-170*t+90*sinf(3*t+phase),r,RGB{1,.58f,.15f}*(a*(120+80*r)));
    }
}
void silk(float t){
    // Rotating strands of an elliptical helix. Overlapping fibres give caustic ridges.
    for(int i=0;i<520;i++){
        float v=(i-260.f)/260, n=spread(), rnd=random01();
        float phase=v*1.45f+.075f*n+2.5f*t;
        float intensity=(.024f+std::pow(rnd,10.f))*(.28f+.72f*sq(cosf(v*8)));
        for(int j=-2100;j<2100;j+=2){
            float u=j/1920.f, theta=phase+u*3.5f+.74f*cosf(u*4+v+t*2);
            float z=sinf(theta),y=cosf(theta)*(505+v*180)+220*sinf(u*3.2f-t*3)+130*v;
            float x=j+125*z;
            float depth=1.25f+1.3f*(1-z);
            RGB c=mix({.16f,.05f,1},{.035f,.93f,1},sat(.6f+.4f*z+.3f*v));
            float l=intensity*(.52f+.48f*cosf(theta*2+u*4))*(.24f+.76f*sq(.5f+.5f*z));
            point(x,y,depth,depth,c*(l*220/(depth*depth)));
            if(j%12==0) point(x,y,22,22,c*(.35f*l));
            if((j+int(rnd*6000))%3851==0) sparkle(x,y,2+5*rnd,c*(30+180*sat(2*l)));
        }
    }
    for(int i=0;i<3700;i++){
        float x=random01()*4200-2100,y=random01()*2200-1100;
        float r=1+11*std::pow(random01(),10.f),a=random01();
        point(x-t*170,y+60*sinf(x+t*4),r,r,RGB{.032f,.55f,1}*(a*58/r));
    }
}
void iris(float t){
    // Fly through a rotating spiral of chromatic filaments.
    for(int i=0;i<670;i++){
        float a=TAU*random01(),p=spread(),rnd=random01();
        float strength=(.015f+std::pow(rnd,11.f))*(.5f+.5f*sinf(a*19));
        for(int j=0;j<960;j++){
            float z=j/960.f;
            float theta=a+1.45f*z+t*1.12f+.32f*sinf(z*6+t*3+a*2);
            float r=(225+2450*z*z)*(1+.19f*sinf(5*theta-z*8-t*2)+.03f*p);
            float x=cosf(theta)*r+280*sinf(z*4+t*2);
            float y=sinf(theta)*r+120*cosf(z*6+t*3);
            float b=theta+z*1.4f+t*2;
            RGB c={sq(.5f+.5f*cosf(b)),sq(.5f+.5f*cosf(b-2.0944f)),sq(.5f+.5f*cosf(b-4.1888f))};
            float l=strength*(.075f+.925f*sq(.5f+.5f*cosf(a*4+z*14-t*5)))*smooth(z*3);
            float width=2.1f+5*z*z;
            point(x,y,width,width,c*(260*l));
            if(j%6==0)point(x,y,26,26,c*(3*l));
            if((j+i*31)%701==0)sparkle(x,y,width*1.7f,c*(150+1200*l));
        }
    }
    for(int i=0;i<4900;i++){
        float a=random01()*TAU,z=fmodf(random01()+.32f*t,1.f),r=120+2350*z*z;
        float k=random01(),o=1+8*sq(z)*sq(k);
        sparkle(r*cosf(a)+210*sinf(t*2),r*sinf(a),o*.55f,RGB{1,.77f,.83f}*(k*82*smooth(z*2)));
    }
}

float pq(float l){
    float p=powf(l*.0001f,2610.f/16384);
    return powf((3424.f/4096+(2413.f/128)*p)/(1+(2392.f/128)*p),2523.f/32);
}
float lut[65536];
float enc(float l){return lut[std::clamp((int)(l*64+.5f),0,65535)];}
void writeFrame(float peak,int frame){
    double sum=0,level=0;
    float mx=0;
    for(int y=0;y<H;y+=2)for(int x=0;x<W;x+=2){
        float cb=0,cr=0;
        for(int n:{0,1,W,W+1}){
            int j=y*W+x+n;
            RGB c=buf[j]*(frame<120?19.f:frame<240?25.f:6.f);
            c=c*(peak/(peak+std::max({c.r,c.g,c.b})));
            // linear Display-P3 D65 to BT.2020
            float r=.753833f*c.r+.198597f*c.g+.04757f*c.b;
            float g=.045744f*c.r+.941777f*c.g+.012479f*c.b;
            float b=std::max(0.f,-.00121f*c.r+.017602f*c.g+.983608f*c.b);
            float m=std::max({r,g,b});
            sum+=m; mx=std::max(m,mx);
            r=enc(r);g=enc(g);b=enc(b);
            level+=std::max({r,g,b});
            float yp=.2627f*r+.678f*g+.0593f*b;
            out[j]=(uint16_t)(64.5f+876*yp);
            cb+=(b-yp)/1.8814f; cr+=(r-yp)/1.4746f;
        }
        int i=N+(y/2)*(W/2)+x/2;
        out[i]=(uint16_t)(512.5f+224*cb);
        out[i+N/4]=(uint16_t)(512.5f+224*cr);
    }
    fprintf(stderr,"%d %.2f %.2f %.2f\n",frame,mx,sum/N,level/N*4095);
    if(fwrite(out,sizeof(uint16_t),N*3/2,stdout)!=N*3/2)std::exit(1);
}
int main(int argc,char** argv){
#ifdef _WIN32
    _setmode(_fileno(stdout),_O_BINARY);
#endif
    buf=new RGB[N];
    out=new uint16_t[N*3/2];
    for(int i=0;i<65536;i++)lut[i]=pq(i/64.f);
    for(int shot=0;shot<3;shot++)for(int i=0;i<120;i++){
        if(argc==2 && i!=50)continue;
        if(argc==3 && (shot*120+i<std::atoi(argv[1]) || shot*120+i>=std::atoi(argv[2])))continue;
        state=4858;
        std::fill(buf,buf+N,RGB{});
        float t=i/120.f;
        if(shot==0)dunes(t);
        if(shot==1)silk(t);
        if(shot==2)iris(t);
        writeFrame(shot==1?400:1000,shot*120+i);
    }
}
