import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

// project= on /locations, /partners, /requests and SC-23 (X-05, handoff §5): read, kept on links and through next=.
const helpers = () => import('../../app/partners/project-param.js');
const ID = 'd74c8638-b266-5ed1-bc2c-ca130a0463da';

describe('project= on the partner pages (X-05)', () => {
  test('projectParam reads a project id and ignores anything else', async () => {
    const { projectParam } = await helpers();
    assert.equal(projectParam({ project: ID }), ID);
    assert.equal(projectParam({ project: 'not-an-id' }), null);
    assert.equal(projectParam({ project: [ID, ID] }), null, 'a repeated parameter is not trusted');
    assert.equal(projectParam({}), null);
    assert.equal(projectParam(undefined), null);
  });

  test('withProject adds project= after any query and leaves links alone without a project', async () => {
    const { withProject } = await helpers();
    assert.equal(withProject('/partners', ID), `/partners?project=${ID}`);
    assert.equal(withProject('/partners?group=casting', ID), `/partners?group=casting&project=${ID}`);
    assert.equal(withProject('/partners/ben-xua#checked', ID), `/partners/ben-xua?project=${ID}#checked`);
    assert.equal(withProject('/partners?group=casting', null), '/partners?group=casting');
  });

  test('sign-in keeps project= through next= (SC-19 #11, SC-20 #13, SC-23, /requests)', async () => {
    const { loginHref, requestHref } = await helpers();
    assert.equal(loginHref(`/requests?project=${ID}`), `/login?next=${encodeURIComponent(`/requests?project=${ID}`)}`);
    assert.equal(requestHref('ben-xua', false, ID), `/login?next=${encodeURIComponent(`/partners/ben-xua/request?project=${ID}`)}`);
    assert.equal(requestHref('ben-xua', true, ID), `/partners/ben-xua/request?project=${ID}`);
    assert.equal(requestHref('ben-xua', false, null), `/login?next=${encodeURIComponent('/partners/ben-xua/request')}`,
      'without a project it is the link of directory-view sendRequestHref');
  });
});
