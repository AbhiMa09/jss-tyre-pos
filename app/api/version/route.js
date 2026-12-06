export const dynamic = "force-dynamic";

export async function GET() {
  const version =
    process.env.NEXT_PUBLIC_APP_VERSION ||
    process.env.VERCEL_GIT_COMMIT_SHA ||
    "1.0.0";
  return Response.json({ version });
}
