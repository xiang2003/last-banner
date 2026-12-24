import type { Tale } from "./scrollPaint";

/** A scroll's pictures as files, to be put away. */
export async function packTale(tale: Tale<HTMLCanvasElement>): Promise<Tale<ArrayBuffer>> {
  const files = tale.leaves.map(async ({ title, at, picture }) => {
    const file = await new Promise<Blob | null>((done) => picture.toBlob(done));
    return file ? [{ title, at, picture: await file.arrayBuffer() }] : [];
  });
  return { facts: tale.facts, leaves: (await Promise.all(files)).flat() };
}

/** And back again. */
export async function unpackTale(tale: Tale<ArrayBuffer>): Promise<Tale<HTMLCanvasElement>> {
  const leaves = tale.leaves.map(async ({ title, at, picture }) => {
    const image = await createImageBitmap(new Blob([picture], { type: "image/png" }));
    const canvas = document.createElement("canvas");
    canvas.width = image.width;
    canvas.height = image.height;
    canvas.getContext("2d")!.drawImage(image, 0, 0);
    return { title, at, picture: canvas };
  });
  return { facts: tale.facts, leaves: await Promise.all(leaves) };
}
