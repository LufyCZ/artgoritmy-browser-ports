export class Plane {
  constructor(gl) {
    this.gl = gl; this.va = gl.createVertexArray(); gl.bindVertexArray(this.va);
    this.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1, 1, 0]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
  }
  render() { this.gl.bindVertexArray(this.va); this.gl.drawArrays(this.gl.TRIANGLES, 0, 6); }
}
