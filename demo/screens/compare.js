// Screen 5: the same night, with and without the product.
import { BRAND } from '../brand.js';
import { COMMUNITY, INCIDENTS } from '../data.js';
import { weekday, dayOffset } from '../dates.js';
import { esc, still, paintStills, icon, PILOT_URL } from '../ui.js';

export function mount(main) {
  const d = n => weekday(dayOffset(n));
  const today = [
    { when: `${d(0)}, 8:40 AM`, what: 'A Sorrel Ct resident, scrolling through 17 overnight notifications in their doorbell app, notices a person on their driveway at 3:42 AM.' },
    { when: `${d(0)}, 9:05 AM`, what: 'They post in the neighborhood’s Nextdoor group: “Anyone else see someone on Sorrel last night?” By evening the thread has 23 replies. Two describe a car from a different night. A few start guessing who it was.' },
    { when: `${d(0)} and ${d(1)}`, what: 'Six neighbors go looking. Between them they use four different camera apps. Two find nothing. One finds the second driveway clip. One cannot export a clip without a paid plan and films their phone screen instead.' },
    { when: `${d(2)}, 10:30 AM`, what: 'The board president emails the management company for the path-entrance recording, because only the installer can export from the HOA’s recorder.' },
    { when: `${d(3)}, 2:00 PM`, what: 'The recording arrives as a three-hour file. A volunteer scrubs through it to 3:49 AM. One camera’s clock turns out to be four minutes off, so the order of events is argued over.' },
    { when: `${d(3)}, evening`, what: 'The clips finally sit in one group text. Nobody has noticed that the pedestrian gate was open all night, and the thread has moved on.' },
  ];
  const withIt = [
    { when: `${d(0)}, 6:10 AM`, what: 'The report lists two sightings of a person on foot on HOA cameras, at 3:36 and 3:49 AM, with both clocks checked. It also lists the pedestrian gate standing open.' },
    { when: `${d(0)}, 6:10 AM`, what: 'One request goes to the four registered homes on Sorrel Ct, for 3:35 to 3:55 AM only.' },
    { when: `${d(0)}, 6:28–6:33 AM`, what: 'Two residents tap “Share this clip”. One declines. One has not answered. All of that is fine.' },
    { when: `${d(0)}, 6:34 AM`, what: 'The incident summary is updated: four clips in time order, what was observed kept apart from what was inferred, and the stretch no camera saw marked as such.' },
    { when: `${d(0)}, when the reviewer has coffee`, what: 'One board reviewer reads it in about three minutes, notifies the two households, and sends the gate item to the property manager. Both actions are logged.' },
  ];
  const rows = [
    ['Time until the clips are in one place', 'About three days', 'The same morning'],
    ['People who had to go looking', 'Six neighbors, the board president, the management company', 'One reviewer; two residents who each tapped once'],
    ['Apps involved', 'Four camera apps, a neighborhood thread, email, a group text', 'One'],
    ['Where it was discussed', 'A public thread, with guesses about who it was', 'A private summary that separates observed from inferred'],
    ['Whose footage was seen, and by whom', 'Whatever anyone chose to post, seen by the whole group', 'Two clips residents approved, seen by designated reviewers'],
    ['What was missed', 'The gate standing open all night; the camera clock that was off', 'Still nothing from the east end of Sorrel Ct, which no camera sees'],
  ];
  const tl = list => `<ol class="cmp-tl">${list.map(s => `<li><p class="cmp-when">${esc(s.when)}</p><p>${esc(s.what)}</p></li>`).join('')}</ol>`;

  main.innerHTML = `
  <article class="page">
    <header class="masthead">
      <p class="eyebrow">Without ${esc(BRAND.name)} / ${esc(COMMUNITY.name)}</p>
      <h1 tabindex="-1">The same night, the way it usually goes</h1>
      <p class="lede">Here is last night’s Sorrel Ct item twice: first as it typically comes together today, then as it did in this demo. Nothing here is a knock on neighbors or their apps. The pieces simply are not connected, and nobody’s job is to connect them.</p>
    </header>

    <div class="cmp">
      <section class="cmp-col before" aria-labelledby="h-before">
        <p class="eyebrow">Today</p>
        <h2 id="h-before">Three days, six neighbors, four apps</h2>
        ${tl(today)}
        <p class="cmp-result"><strong>Result:</strong> a partial set of clips after three days, no agreed order of events, and a public thread that speculated about a neighbor.</p>
      </section>
      <section class="cmp-col after" aria-labelledby="h-after">
        <p class="eyebrow">With ${esc(BRAND.name)}</p>
        <h2 id="h-after">One request, answered with a tap</h2>
        ${tl(withIt)}
        <a class="cmp-packet" href="#/incident/B">${still(INCIDENTS.B.thumb)}<span><strong>${esc(INCIDENTS.B.ref)}</strong><br>${esc(INCIDENTS.B.cardTitle)}<br><span class="more">Open the incident summary ${icon.arrow}</span></span></a>
        <p class="cmp-result"><strong>Result:</strong> one incident summary the same morning, with every view and share logged.</p>
      </section>
    </div>

    <section class="block" aria-labelledby="h-side">
      <h2 id="h-side">Side by side</h2>
      <div class="table-wrap"><table class="grid cmp-table">
        <thead><tr><th scope="col"><span class="visually-hidden">Measure</span></th><th scope="col">Today</th><th scope="col">With ${esc(BRAND.name)}</th></tr></thead>
        <tbody>${rows.map(r => `<tr><th scope="row">${esc(r[0])}</th><td data-label="Today">${esc(r[1])}</td><td data-label="With ${esc(BRAND.name)}">${esc(r[2])}</td></tr>`).join('')}</tbody>
      </table></div>
    </section>

    <section class="block fairness" aria-labelledby="h-fair">
      <h2 id="h-fair">What does not change</h2>
      <p>${esc(BRAND.name)} does not stop anything from happening and does not call anyone. It cannot see where there is no camera, and a resident can always say no. What it changes is the path from “something may have happened” to “here is what the cameras recorded”: from three days of asking around to one morning.</p>
    </section>

    <p class="cta-row"><a class="link" href="${PILOT_URL}">Request a pilot <span aria-hidden="true">&rarr;</span></a><a class="link" href="#/report">Back to the report</a></p>
  </article>`;
  paintStills(main);
  return { update() {} };
}
