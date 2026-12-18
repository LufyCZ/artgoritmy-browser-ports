package ppg.pisces;
import org.teavm.jso.JSObject;
import org.teavm.jso.JSFunctor;
import org.teavm.jso.JSExport;

public class Bridge implements PathConsumer2D {
  @JSFunctor
  public interface Sink extends JSObject {
    void send(int op,float a,float b,float c,float d,float e,float f);
  }
  private final Sink sink;
  private Bridge(Sink sink) { this.sink=sink; }
  public void moveTo(float x,float y){sink.send(0,x,y,0,0,0,0);}
  public void lineTo(float x,float y){sink.send(1,x,y,0,0,0,0);}
  public void quadTo(float a,float b,float c,float d){sink.send(2,a,b,c,d,0,0);}
  public void curveTo(float a,float b,float c,float d,float e,float f){sink.send(3,a,b,c,d,e,f);}
  public void closePath(){sink.send(4,0,0,0,0,0,0);}
  public void pathDone(){}
  public long getNativeConsumer(){return 0;}
  public static void main(String[] args) {}
  private static float adjust(float f){return (float)Math.floor(f+0.25f)+0.25f-f;}
  @JSExport
  public static void stroke(float ax,float ay,float bx,float by,float cx,float cy,float dx,float dy,float width,Sink sink) {
    final Stroker s=new Stroker(new Bridge(sink),width,Stroker.CAP_SQUARE,Stroker.JOIN_MITER,10);
    final float adx=adjust(ax),ady=adjust(ay),ddx=adjust(dx),ddy=adjust(dy);
    s.moveTo(ax+adx,ay+ady);
    s.curveTo(bx+adx,by+ady,cx+ddx,cy+ddy,dx+ddx,dy+ddy);
    s.pathDone();
  }
}
