import {webGLSource} from './GLSLSrcSplatter.js';

export class GLSLProgram {
  constructor(gl, vertexSource) { this.gl = gl; this.vertexSource = vertexSource; this.mProgramId = null; }
  shader(type, source, filename) {
    const gl = this.gl, adapted = webGLSource(source), shader = gl.createShader(type);
    if (!shader) throw new Error('Unable to glCreateShader!');
    gl.shaderSource(shader, adapted); gl.compileShader(shader);
    const log = gl.getShaderInfoLog(shader);
    if (log.length || !gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader); throw new Error(`${filename}: \n${log}`);
    }
    return shader;
  }
  addReplaceShader(fragmentSource) {
    const gl = this.gl;
    const fragment = this.shader(gl.FRAGMENT_SHADER, fragmentSource, 'SourceShader');
    let vertex;
    try { vertex = this.shader(gl.VERTEX_SHADER, this.vertexSource, 'basic.vs'); }
    catch (err) { gl.deleteShader(fragment); throw err; }
    const program = gl.createProgram();
    gl.attachShader(program, vertex); gl.attachShader(program, fragment); gl.linkProgram(program);
    gl.deleteShader(vertex); gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const error = gl.getProgramInfoLog(program); gl.deleteProgram(program); throw new Error(error);
    }
    if (this.mProgramId) gl.deleteProgram(this.mProgramId);
    this.mProgramId = program;
  }
  getUniformLocation(name) { return this.gl.getUniformLocation(this.mProgramId, name); }
  use() { this.gl.useProgram(this.mProgramId); }
}
