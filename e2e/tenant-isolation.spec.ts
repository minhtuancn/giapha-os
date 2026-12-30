import { expect, test } from "@playwright/test";

// Signed in as a member of the sample family, tries to read and change the
// second family from seed-isolation.sql through every route that takes an id.

const FATHER = "b0000000-0000-0000-0000-000000000001";
const CHILD = "b0000000-0000-0000-0000-000000000002";
const BRANCH = "b1000000-0000-0000-0000-000000000001";
const FAMILY_EVENT = "b2000000-0000-0000-0000-000000000001";
const GRAVE = "b3000000-0000-0000-0000-000000000001";
const RELATIONSHIP = "b4000000-0000-0000-0000-000000000001";
const CUSTOM_EVENT = "b5000000-0000-0000-0000-000000000001";
const GROUP = "b6000000-0000-0000-0000-000000000001";
const POST = "b7000000-0000-0000-0000-000000000001";
const STORY = "b8000000-0000-0000-0000-000000000001";
const TALK = "ba000000-0000-0000-0000-000000000001";
const WEBHOOK = "b9000000-0000-0000-0000-000000000001";
const FAMILY_B = "00000000-0000-0000-0000-0000000000b2";
const OWN_PERSON = "10000000-0000-0000-0000-000000000001";

// __tests__/lib/db/tenant-routes.test.ts fails when a GET route is missing here.
const API_READS = [
  "/persons?limit=1000",
  `/persons/${FATHER}`,
  `/persons/${FATHER}/details`,
  `/persons/${FATHER}/photos`,
  `/persons/${FATHER}/relationships`,
  "/persons/elsewhere?q=Father",
  "/persons/check-duplicate?name=Father&full_name=Father",
  `/persons/namesakes?name=An%20Father&parents=${CHILD}`,
  "/branches",
  "/cemeteries",
  "/events?limit=1000",
  "/backup",
  "/backup/files?file=storage://photos/x/y.jpg",
  "/export",
  "/export?format=json",
  "/export?format=csv",
  "/export?format=gedcom",
  "/family-news",
  `/family-news?family_id=${FAMILY_B}`,
  `/gallery?family_id=${FAMILY_B}`,
  `/gallery/albums?family_id=${FAMILY_B}`,
  "/graves",
  `/graves/${GRAVE}/photos`,
  `/graves/${GRAVE}/tributes`,
  `/groups?family_id=${FAMILY_B}`,
  "/invitations",
  "/me",
  "/members",
  `/members/${FATHER}`,
  `/members/${FATHER}/relationships`,
  "/moderation/reports?status=open",
  `/posts?family_id=${FAMILY_B}`,
  "/feed",
  `/feed?family_id=${FAMILY_B}`,
  `/feed?post=${POST}`,
  `/feed/live?since=2020-01-01T00:00:00Z&family_id=${FAMILY_B}&ids=${POST}`,
  "/relationships?limit=1000",
  `/relationships?person_id=${FATHER}`,
  "/settings",
  "/stats",
  "/stories",
  `/stories?person_id=${FATHER}`,
  "/sync",
  "/webhooks",
  "/activity-feed",
  "/ai/config",
  `/ai/config?family_id=${FAMILY_B}`,
  "/ai/conversations",
  `/ai/conversations/${TALK}`,
  "/ocr/config",
  "/families",
  "/federation/links",
  "/admin/sessions",
  "/admin/social/accounts",
  "/persons/search?q=Father",
  "/groups/nhom-bi-mat",
  `/groups/${GROUP}/posts`,
  `/groups/${GROUP}/members`,
  `/groups/${GROUP}/media`,
  `/posts/${POST}/comments`,
  `/stories/${STORY}/comments`,
  `/webhooks/${WEBHOOK}`,
  `/webhooks/${WEBHOOK}/deliveries`,
  "/admin/api-keys",
  "/federation/invites",
  "/favorites",
  "/notifications",
  "/auth/me",
];

const PAGES = [
  "/dashboard",
  `/dashboard/members/${FATHER}`,
  `/dashboard/members/${FATHER}/edit`,
  "/dashboard/branches",
  `/dashboard/branches/${BRANCH}`,
  "/dashboard/graves",
  "/dashboard/graves/3d",
  `/dashboard/graves/${GRAVE}`,
  "/dashboard/family-events",
  `/dashboard/family-events/${FAMILY_EVENT}`,
  "/dashboard/events",
  `/dashboard/events/${CUSTOM_EVENT}`,
  "/dashboard/map",
  "/dashboard/cemetery-map",
  "/dashboard/cemetery-map/country",
  `/dashboard/graves/care?grave=${GRAVE}`,
  "/dashboard/couples",
  "/dashboard/tree",
  "/dashboard/kinship",
  "/dashboard/lineage",
  "/dashboard/calendar",
  "/dashboard/stats",
  "/dashboard/fengshui",
  "/dashboard/tuvi",
  "/dashboard/tuvi/compare",
  "/dashboard/history",
  "/dashboard/members/new",
  `/dashboard/members/${FATHER}/suggest`,
  `/dashboard/members/${FATHER}/letters`,
  "/dashboard/account",
  "/dashboard/proposals",
  "/dashboard/welcome",
  `/dashboard/families/${FAMILY_B}`,
  "/dashboard/announcements",
  "/dashboard/invitations",
  "/dashboard/settings/branches",
  "/dashboard/ai-relationship",
  "/f/bi-mat/dashboard",
  "/f/bi-mat/tree",
  "/f/bi-mat/members",
  `/memorial/${FATHER}`,
  "/p/bi-mat",
  "/gia-pha-cong-khai/bi-mat",
  "/gia-pha-cong-khai",
  "/community",
  "/families/community",
];

const API_WRITES: [string, string, object?][] = [
  ['PATCH',`/persons/${FATHER}`,{note:'pwn'}],
  ['PATCH',`/persons/${FATHER}/birth-order`,{birth_order:9}],
  ['PATCH',`/persons/${FATHER}/details`,{phone_number:'x'}],
  ['POST',`/persons/${FATHER}/verify`,{}],
  ['PATCH',`/branches/${BRANCH}`,{name:'pwn'}],
  ['POST',`/branches/${BRANCH}/members`,{add:[OWN_PERSON]}],
  ['POST',`/branches/${BRANCH}/members`,{line:true}],
  ['PATCH',`/relationships/${RELATIONSHIP}`,{note:'pwn'}],
  ['POST','/relationships',{person_a:FATHER,person_b:CHILD,type:'godparent'}],
  ['POST','/relationships',{person_a:FATHER,person_b:OWN_PERSON,type:'godparent'}],
  ['POST','/tuvi/chart',{person_id:FATHER,personId:FATHER}],
  ['POST','/tuvi/compare',{person_ids:[FATHER,CHILD],personAId:FATHER,personBId:CHILD}],
  ['POST','/ai/suggest-relationship',{person_a_id:FATHER,person_b_id:CHILD}],
  ['POST','/stories',{person_id:FATHER,title:'x',content:'x'}],
  ['POST','/posts',{family_id:FAMILY_B,content:'x'}],
  ['POST','/groups',{family_id:FAMILY_B,name:'x'}],
  ['POST','/family-news',{family_id:FAMILY_B,title:'x',content:'x'}],
  ['POST','/gallery/albums',{family_id:FAMILY_B,name:'x',title:'x'}],
  ['POST','/gallery',{family_id:FAMILY_B,storage_path:'x',filename:'x'}],
  ['PUT','/ai/config',{family_id:FAMILY_B,provider:'openai',api_key:'x'}],
  ['PUT','/ocr/config',{family_id:FAMILY_B}],
  ['PUT','/settings',{site_name:'pwn'}],
  ['PUT','/settings/social',{}],
  ['POST','/admin/family-plan',{family_id:FAMILY_B,plan:'pro',plan_tier:'pro'}],
  ['POST','/webhooks',{family_id:FAMILY_B,url:'https://x.y',events:['person.created']}],
  ['GET','/admin/api-keys'],
  ['DELETE',`/api-keys/${WEBHOOK}`],
  ['DELETE',`/relationships/${RELATIONSHIP}`],
  ['DELETE',`/relationships?id=${RELATIONSHIP}`],
  ['DELETE',`/branches/${BRANCH}`],
  ['DELETE',`/persons/${FATHER}`],
];

async function signIn(request: import("@playwright/test").APIRequestContext, email: string) {
  const response = await request.post("/api/v1/auth/login", { data: { email, password: "Test12345!" } });
  return { authorization: `Bearer ${(await response.json()).access_token}` };
}

test.describe("Tenant isolation", () => {
  test("the owner sees the second family, so the checks below can fail", async ({ request }) => {
    const headers = await signIn(request, "b@test.com");
    const response = await request.get(`/api/v1/persons/${FATHER}`, { headers });
    expect(await response.text()).toContain("SECRETB Father");
  });

  test("API reads never return another family's data", async ({ request }) => {
    const headers = await signIn(request, "test@test.com");
    for (const path of API_READS) {
      for (const extra of [{}, { "x-family-id": FAMILY_B }] as Record<string, string>[]) {
        const response = await request.get(`/api/v1${path}`, { headers: { ...headers, ...extra } });
        const body = (await response.body()).toString("latin1");
        expect.soft(body.includes("SECRETB"), `leak in GET ${path}`).toBe(false);
        expect.soft(response.status(), `GET ${path}`).toBeLessThan(500);
      }
    }
  });

  test("API writes to another family are refused", async ({ request }) => {
    const headers = await signIn(request, "test@test.com");
    for (const [method, path, data] of API_WRITES) {
      const response = await request.fetch(`/api/v1${path}`, { method, headers, data });
      expect.soft(response.status(), `${method} ${path}`).toBeGreaterThanOrEqual(400);
      expect.soft(response.status(), `${method} ${path}`).toBeLessThan(500);
    }
  });

  test("pages never show another family's data", async ({ page }) => {
    test.setTimeout(90_000);
    for (const path of PAGES) {
      for (const suffix of ["", "?family=gia-pha-nguyen", "?family=bi-mat"]) {
        const response = await page.request.get(path + suffix);
        expect.soft((await response.text()).includes("SECRETB"), `leak in ${path}${suffix}`).toBe(false);
        expect.soft(response.status(), path).toBeLessThan(500);
      }
    }
  });

  test("identity headers from the client are ignored", async ({ playwright }) => {
    const guest = await playwright.request.newContext({
      baseURL: "http://localhost:8765",
      storageState: { cookies: [], origins: [] },
      extraHTTPHeaders: {
        "x-user-id": "00000000-0000-0000-0000-0000000000b0",
        "x-user-role": "admin",
        "x-user-email": "b@test.com",
      },
    });
    for (const path of ["/api/v1/persons", `/api/v1/persons/${FATHER}`, "/dashboard/members?family=bi-mat"]) {
      const response = await guest.get(path);
      expect.soft((await response.text()).includes("SECRETB"), path).toBe(false);
    }
    await guest.dispose();
  });
});
