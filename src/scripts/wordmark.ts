import mask from "../assets/wordmark-mask.webp";

/**
 * Shows the forcefield inside the OPENCAM letters, which are part of the header image. They
 * are white already, so light alone can't show on them: the field runs through them in
 * electric blue instead. On HDR screens, in browsers with HDR canvases, it also gets brighter
 * than the page's white.
 */

/** Draws the part of the field that is behind the letters. */
type Draw = (field: HTMLCanvasElement) => void;

/** The part of the field that the letters' canvas covers, as fractions of the field. */
function overlap(canvas: HTMLCanvasElement, field: HTMLCanvasElement) {
  const inner = canvas.getBoundingClientRect();
  const outer = field.getBoundingClientRect();
  return {
    x: (inner.left - outer.left) / outer.width,
    y: (inner.top - outer.top) / outer.height,
    width: inner.width / outer.width,
    height: inner.height / outer.height,
  };
}

function createStandard(canvas: HTMLCanvasElement, letters: ImageBitmap): Draw | undefined {
  const context = canvas.getContext("2d");
  if (!context) return;
  const { width, height } = canvas;
  return (field) => {
    const part = overlap(canvas, field);
    const drawField = () =>
      context.drawImage(
        field,
        part.x * field.width, part.y * field.height, part.width * field.width, part.height * field.height,
        0, 0, width, height,
      );
    context.globalCompositeOperation = "copy";
    drawField();
    // Twice, since the field alone is faint.
    context.globalCompositeOperation = "lighter";
    drawField();
    context.globalCompositeOperation = "source-in";
    context.fillStyle = "#2f8dff";
    context.fillRect(0, 0, width, height);
    context.globalCompositeOperation = "destination-in";
    context.drawImage(letters, 0, 0, width, height);
  };
}

const hdrShader = `
@group(0) @binding(0) var pixels: sampler;
@group(0) @binding(1) var field: texture_2d<f32>;
@group(0) @binding(2) var letters: texture_2d<f32>;
@group(0) @binding(3) var<uniform> part: vec4f;

struct Corner { @builtin(position) position: vec4f, @location(0) uv: vec2f }

@vertex fn vertex(@builtin(vertex_index) index: u32) -> Corner {
  let uv = vec2f(f32((index << 1u) & 2u), f32(index & 2u));
  return Corner(vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, 0.0, 1.0), uv);
}

@fragment fn fragment(corner: Corner) -> @location(0) vec4f {
  let energy = min(1.0, 2.0 * textureSample(field, pixels, part.xy + corner.uv * part.zw).a);
  let alpha = energy * textureSample(letters, pixels, corner.uv).a;
  // Above 1 is brighter than white. Red stays below it, so the energy is still a visible
  // blue when the screen has no brightness to spare.
  return vec4f(vec3f(0.6, 1.4, 2.1) * alpha, alpha);
}
`;

// TypeScript's DOM types don't include WebGPU, hence the "any"s.
async function createHdr(canvas: HTMLCanvasElement, letters: ImageBitmap): Promise<Draw | undefined> {
  const gpu = (navigator as any).gpu;
  if (!gpu || !window.matchMedia("(dynamic-range: high)").matches) return;
  // On a spare canvas first: once a canvas has a WebGPU context it can't go back to 2D.
  const configure = (target: HTMLCanvasElement | OffscreenCanvas, device: any) => {
    const context = target.getContext("webgpu" as any) as any;
    context?.configure({
      device,
      format: "rgba16float",
      alphaMode: "premultiplied",
      toneMapping: { mode: "extended" },
    });
    return context?.getConfiguration?.()?.toneMapping?.mode === "extended" ? context : undefined;
  };

  const adapter = await gpu.requestAdapter();
  const device = await adapter?.requestDevice();
  if (!device || !configure(new OffscreenCanvas(1, 1), device)) return;

  const module = device.createShaderModule({ code: hdrShader });
  const pipeline = await device.createRenderPipelineAsync({
    layout: "auto",
    vertex: { module, entryPoint: "vertex" },
    fragment: { module, entryPoint: "fragment", targets: [{ format: "rgba16float" }] },
  });
  const context = configure(canvas, device);

  // 0x16: copy destination, texture binding and render attachment.
  const createTexture = (width: number, height: number) =>
    device.createTexture({ size: [width, height], format: "rgba8unorm", usage: 0x16 });
  const lettersTexture = createTexture(letters.width, letters.height);
  device.queue.copyExternalImageToTexture({ source: letters }, { texture: lettersTexture }, [letters.width, letters.height]);
  const pixels = device.createSampler({ magFilter: "linear", minFilter: "linear" });
  // 0x48: uniform and copy destination.
  const part = device.createBuffer({ size: 16, usage: 0x48 });
  let fieldTexture: any;
  let bindings: any;

  return (field) => {
    if (fieldTexture?.width !== field.width || fieldTexture?.height !== field.height) {
      fieldTexture?.destroy();
      fieldTexture = createTexture(field.width, field.height);
      bindings = device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: pixels },
          { binding: 1, resource: fieldTexture.createView() },
          { binding: 2, resource: lettersTexture.createView() },
          { binding: 3, resource: { buffer: part } },
        ],
      });
    }
    device.queue.copyExternalImageToTexture(
      { source: field },
      { texture: fieldTexture, premultipliedAlpha: true },
      [field.width, field.height],
    );
    const { x, y, width, height } = overlap(canvas, field);
    device.queue.writeBuffer(part, 0, new Float32Array([x, y, width, height]));

    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        { view: context.getCurrentTexture().createView(), loadOp: "clear", storeOp: "store", clearValue: [0, 0, 0, 0] },
      ],
    });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bindings);
    pass.draw(3);
    pass.end();
    device.queue.submit([encoder.finish()]);
  };
}

export async function createWordmark(canvas: HTMLCanvasElement): Promise<Draw | undefined> {
  const image = new Image();
  image.src = mask.src;
  await image.decode();
  const letters = await createImageBitmap(image);
  canvas.width = letters.width;
  canvas.height = letters.height;
  const hdr = await createHdr(canvas, letters).catch(() => undefined);
  return hdr ?? createStandard(canvas, letters);
}
