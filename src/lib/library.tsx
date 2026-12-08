import { createLibrary, defineComponent } from "@openuidev/react-lang";
import { z } from "zod/v4";

export const Pixel = defineComponent({
  name: "Pixel",
  description: "One square pixel at column x, row y (0-based, top-left is 0,0), filled with a hex color.",
  props: z.object({
    x: z.number().int(),
    y: z.number().int(),
    color: z.string().describe('Hex color, e.g. "#ff8800"'),
  }),
  component: ({ props }) => {
    const { x, y, color } = props;
    if (x < 0 || y < 0) return null;
    // Pixels past the edge land in zero-size implicit tracks, so they never stretch the canvas.
    return <div className="pixel" style={{ gridColumn: x + 1, gridRow: y + 1, background: color }} />;
  },
});

export const Canvas = defineComponent({
  name: "Canvas",
  description: "A blank grid of width x height pixels. Unpainted pixels stay blank paper.",
  props: z.object({
    width: z.number().int().describe("Columns (length), 8 to 128"),
    height: z.number().int().describe("Rows (breadth), 8 to 128"),
    pixels: z.array(Pixel.ref),
  }),
  component: ({ props, renderNode }) => {
    const width = clamp(props.width);
    const height = clamp(props.height);
    return (
      <div
        className="canvas"
        style={{
          ["--cols" as string]: width,
          ["--rows" as string]: height,
          gridTemplateColumns: `repeat(${width}, 1fr)`,
          gridTemplateRows: `repeat(${height}, 1fr)`,
          aspectRatio: `${width} / ${height}`,
        }}
      >
        {renderNode(props.pixels)}
      </div>
    );
  },
});

function clamp(n: number) {
  return Math.min(128, Math.max(1, Math.round(n || 0)));
}

export const library = createLibrary({
  root: "Canvas",
  components: [Canvas, Pixel],
});
