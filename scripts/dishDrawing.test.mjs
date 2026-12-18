// Run with `npm test`. Checks which drawing a recipe without a photo gets (src/lib/dishDrawing.ts).
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { test } from 'node:test';

register('./tsResolve.mjs', import.meta.url);
const { dishKind, dishKinds } = await import('../src/lib/dishDrawing.ts');

test('a word of the title, also inside a German compound', () => {
  assert.equal(dishKind('Warm up bakery bread'), 'bread');
  assert.equal(dishKind('Shakshuka with feta'), 'pan');
  assert.equal(dishKind('Omas Apfelkuchen mit Streuseln'), 'cake');
  assert.equal(dishKind('Käsespätzle'), 'pasta');
  assert.equal(dishKind('Kürbissuppe mit Ingwer'), 'soup');
  assert.equal(dishKind('Zimtsterne'), 'star');
  assert.equal(dishKind('THAI GREEN CURRY'), 'curry');
});

test('a dish wins over an ingredient', () => {
  assert.equal(dishKind('Lemon pasta'), 'pasta');
  assert.equal(dishKind('Grandma’s Sunday apple and cinnamon layer cake'), 'cake');
  assert.equal(dishKind('Baked apples'), 'apple');
});

test('a whole word beats part of one, and of two dishes the later one', () => {
  assert.equal(dishKind('Pfannkuchen'), 'pancakes');
  assert.equal(dishKind('Eierkuchen mit Apfelmus'), 'pancakes');
  assert.equal(dishKind('Fluffy pancake'), 'pancakes');
  assert.equal(dishKind('Flammkuchen'), 'pizza');
  assert.equal(dishKind('Lebkuchen'), 'star');
  assert.equal(dishKind('Chicken noodle soup'), 'soup');
  assert.equal(dishKind('Egg fried rice'), 'rice');
  assert.equal(dishKind('Rice pudding'), 'dessert');
  assert.equal(dishKind('Steak sandwich'), 'sandwich');
});

test('an exact keyword only matches the whole word', () => {
  assert.equal(dishKind('Baked beans'), 'pot');
  assert.equal(dishKind('Vegetable bake'), 'stew');
});

test('the tags when the title finds nothing, then the pot', () => {
  assert.equal(dishKind('Mum’s special', ['Soup']), 'soup');
  assert.equal(dishKind('Lemon pasta', ['Soup']), 'pasta');
  assert.equal(dishKind('Overnight oats'), 'pot');
  assert.equal(dishKind('', []), 'pot');
});

test('every kind is known', () => {
  assert.equal(dishKinds.length, 35);
  assert.ok(dishKinds.includes('pot'));
});
