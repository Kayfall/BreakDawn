import book from "../../../content/book.json";

export const dynamic = "force-static";
export const dynamicParams = false;
export function generateStaticParams() {
  return book.map((_, index) => ({ id: String(index) }));
}
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return Response.json(book[Number(id)].paragraphs);
}
