import test from "node:test";
import assert from "node:assert/strict";
import {isFeedPost,publicFeed} from "../src/animeFeed.js";
const base={id:"a",text:"",createdAt:"2026-12-05T00:00:00Z",visibility:"public",spoiler:true};
test("media-only posts preserve attachments and spoiler flag",()=>{const p={...base,media:{kind:"image",url:"https://example.com/a.gif"}};assert.equal(isFeedPost(p),true);assert.deepEqual(publicFeed([p])[0].media,p.media);assert.equal(publicFeed([p])[0].spoiler,true);assert.deepEqual(publicFeed([{...p,visibility:"private"}]),[]);});
test("reject empty posts and unsafe attachment URLs",()=>{assert.equal(isFeedPost(base),false);for(const url of ["javascript:alert(1)","http://example.com/a","https://"])assert.equal(isFeedPost({...base,media:{kind:"image",url}}),false);});

 test("public feed keeps pinned public post first and excludes private pins",()=>{const base={text:"test",spoiler:false,visibility:"public"};const result=publicFeed([{...base,id:"new",createdAt:"2026-12-05"},{...base,id:"old",createdAt:"2026-12-01",pinned:true},{...base,id:"private",createdAt:"2026-12-06",visibility:"private",pinned:true}]);assert.deepEqual(result.map(p=>p.id),["old","new"]);assert.equal(result[0].pinned,true);});

test("drafts never appear in public feed even with public visibility",()=>{const p={...base,text:"draft",draft:true};assert.equal(isFeedPost(p),true);assert.deepEqual(publicFeed([p]),[]);assert.equal(isFeedPost({...p,draft:"true"}),false);});
