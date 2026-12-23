// The audio thread's own copy of the Blood module.
class Mary extends AudioWorkletProcessor {
  constructor({ processorOptions: { module } }) {
    super()
    const b = this.b = new WebAssembly.Instance(module, {}).exports
    b.__wasm_call_ctors?.()
    this.state = b.blood_alloc(512, 16); this.tail = b.blood_alloc(16384 * 4, 16); this.out = b.blood_alloc(256 * 4, 16)
    b.mary_quiet(this.state)
    this.events = 0
    this.port.onmessage = ({ data }) => { this.events |= data.events; this.next = data }
    this.view()
    this.t.fill(0)
  }
  view() { const m = this.b.memory.buffer; this.f = new Float32Array(m, this.state, 8); this.u = new Uint32Array(m, this.state, 8); this.t = new Float32Array(m, this.tail, 16384); this.o = new Float32Array(m, this.out, 256) }
  process(_, [[left, right]]) {
    if (this.f.buffer.byteLength === 0) this.view()
    if (this.next) { this.f.set(this.next.set); this.next = null }
    this.u[7] = this.events; this.events = 0
    this.b.mary_sound(this.state, this.tail, 16384, this.out, 256)
    for (let i = 0; i < 128; i++) { left[i] = this.o[i * 2]; if (right) right[i] = this.o[i * 2 + 1] }
    return true
  }
}
registerProcessor('mary', Mary)
