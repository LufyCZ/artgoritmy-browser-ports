// TMouseLogic (Mouse.cpp / Mouse.h)
export class TMouseLogic {
  constructor() {
    this.m_leftDown = false; this.m_rightDown = false;
    this.m_lastPoint = { X: 0, Y: 0 }; this.m_lastOffset = { X: 0, Y: 0 };
    this.m_lastRMBDown = { X: 0, Y: 0 };
  }
  SetLMB(v) { this.m_leftDown = v; }
  GetLMB() { return this.m_leftDown; }
  SetRMB(v) { this.m_rightDown = v; }
  GetRMB() { return this.m_rightDown; }
  SetRMBDown(x, y) { this.m_lastRMBDown = { X: x, Y: y }; }
  GetRMBDown() { return this.m_lastRMBDown; }
  SetPosition(x, y) {
    this.m_lastOffset = { X: (x - this.m_lastPoint.X) | 0, Y: (y - this.m_lastPoint.Y) | 0 };
    this.m_lastPoint = { X: x, Y: y };
  }
  GetPosition() { return this.m_lastPoint; }
  GetOffset() { return this.m_lastOffset; }
  GetOffsetDistance() {
    const { X, Y } = this.m_lastOffset;
    return Math.fround(Math.sqrt((Math.imul(X, X) + Math.imul(Y, Y)) | 0));
  }
}
