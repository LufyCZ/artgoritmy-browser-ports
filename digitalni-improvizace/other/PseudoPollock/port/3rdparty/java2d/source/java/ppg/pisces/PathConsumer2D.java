package ppg.pisces;
interface PathConsumer2D {
  void moveTo(float x,float y);
  void lineTo(float x,float y);
  void quadTo(float x1,float y1,float x2,float y2);
  void curveTo(float x1,float y1,float x2,float y2,float x3,float y3);
  void closePath();
  void pathDone();
  long getNativeConsumer();
}
