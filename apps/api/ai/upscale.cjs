// Runs the Real-ESRGAN model on one picture, in its own process (started by src/media/image-ai.ts). The model blocks
// its process for seconds and needs hundreds of MB: this way SMS, email and the other jobs go on, also if it crashes.
const os = require('node:os');
const path = require('node:path');
const ort = require('onnxruntime-node');

os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); // the website goes first

process.once('message', async ({ pixels, width, height }) => {
  // pixels: RGB, 8 bits. An error here ends the process, which the parent reports.
  const size = width * height;
  const input = new Float32Array(3 * size);
  for (let i = 0; i < size; i++) for (let c = 0; c < 3; c++) input[c * size + i] = pixels[i * 3 + c] / 255;
  const model = await ort.InferenceSession.create(path.join(__dirname, 'realesr-general-x4v3.onnx'), {
    intraOpNumThreads: 2, // leave the rest of the server free
  });
  const { output } = await model.run({ input: new ort.Tensor('float32', input, [1, 3, height, width]) });
  const [, , outHeight, outWidth] = output.dims;
  const outSize = outWidth * outHeight;
  const out = new Uint8ClampedArray(3 * outSize); // clamps to 0..255 and rounds
  for (let i = 0; i < outSize; i++)
    for (let c = 0; c < 3; c++) out[i * 3 + c] = output.data[c * outSize + i] * 255;
  process.send({ pixels: Buffer.from(out.buffer), width: outWidth, height: outHeight });
});
