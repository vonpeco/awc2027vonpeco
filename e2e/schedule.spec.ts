import { test, expect } from "@playwright/test";

test("Schedule displays Argentina times, delays and filters", async ({page})=>{
 await page.clock.setFixedTime(new Date("2026-12-05T12:00:00Z"));
 await page.route("**/api/schedule",route=>route.fulfill({json:[
 {title:"PSYREN",route:"psyren",episodeDate:"2026-11-30T11:30:00-03:00",episodeNumber:7,airingStatus:"delayed-air",delayedUntil:"2026-12-07T00:00:00Z",airType:"sub"},
 {title:"Paw & Palaces",route:"paw",episodeDate:"2026-12-02T11:30:00-03:00",episodeNumber:12,donghua:true,airType:"sub"}
 ]}));
 await page.goto("./");
 await page.getByRole("button",{name:"Schedule",exact:false}).first().click();
 await expect(page.getByRole("link",{name:/PSYREN/})).toBeVisible();
 await expect(page.getByRole("link",{name:/PSYREN/})).toContainText("11:30");
 await expect(page.getByRole("link",{name:/PSYREN/})).toContainText("RETRASADO");
 await expect(page.getByRole("link",{name:/PSYREN/})).toContainText("2026-12-07");
 await page.getByLabel("Ocultar donghua").check();
 await expect(page.getByRole("link",{name:/Paw & Palaces/})).toHaveCount(0);
 await page.getByRole("textbox",{name:"Buscar anime"}).fill("no match");
 await expect(page.getByRole("link",{name:/PSYREN/})).toHaveCount(0);
});
test("Schedule reports Worker failure",async ({page})=>{
 await page.route("**/api/schedule",route=>route.fulfill({status:503,body:"Unavailable"}));
 await page.goto("./");
 await page.getByRole("button",{name:"Schedule",exact:false}).first().click();
 await expect(page.getByRole("alert").filter({hasText:"HTTP 503"})).toBeVisible();
});
