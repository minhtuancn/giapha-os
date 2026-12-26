import { getApiDocs } from "@/lib/swagger";
import SwaggerUI from "./SwaggerUI";

export const dynamic = "force-dynamic";

export default async function ApiDocsPage() {
  const spec = await getApiDocs();
  return (
    <div className="min-h-screen bg-white dark:bg-stone-800">
      <SwaggerUI spec={spec as Record<string, unknown>} />
    </div>
  );
}
