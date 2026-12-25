import './modules/prefs.js';
import { Store } from './modules/data/storage.js';
import { weekStreak } from './modules/extras.js';
const store = new Store();
const goal = store.loadSettings().weeklyGoal || 3, all = store.loadHistory();
const { done, streak } = weekStreak(all, goal);
const [ex, name] = [['squat', 'squats'], ['raise', 'lateral raises'], ['curl', 'bicep curls']][all.length % 3];
const rest = done >= goal;
document.querySelector('main').insertAdjacentHTML('afterbegin', `<section class="max-w-3xl mx-auto m-4 p-4 rounded-md border border-outline-variant text-center">
<h2 class="text-title-lg text-primary">Today: ${rest ? 'rest day' : `3 sets of 10 ${name}`}</h2>
<p>${done} of ${goal} days this week, ${streak} week streak</p>
<a class="inline-block mt-2 px-6 py-3 rounded-full bg-accent text-on-accent" href="workout.html?ex=${ex}&target=10&start=1">${rest ? 'Train anyway' : 'Start'}</a></section>`);
