import { test } from "node:test";
import assert from "node:assert/strict";
import { initial, availability, lanes, price } from "./booking.ts";
const ticket = { ...initial, lane: 14, id: 1001, cancelled: false };
test("Два этажа и начальная загрузка", () => {
  for (const level of [1, 2]) {
    const list = lanes(level);
    assert.equal(list.length, level === 1 ? 16 : 6);
    assert.equal(
      list.filter((l) => !availability(l, initial, [])).length,
      level === 1 ? 6 : 2,
    );
  }
});
test("Вместимость", () =>
  assert.equal(availability(1, { ...initial, guests: 5 }, []), "Мало мест"));
test("Проверка второго часа", () => {
  assert.equal(availability(15, initial, []), null);
  assert.equal(availability(15, { ...initial, hours: 2 }, []), "Занято");
});
test("Бронь, другой день и отмена", () => {
  assert.equal(availability(14, initial, [ticket]), "Занято");
  assert.equal(availability(14, { ...initial, day: 1 }, [ticket]), null);
  assert.equal(
    availability(14, initial, [{ ...ticket, cancelled: true }]),
    null,
  );
});
test("Стоимость", () => {
  assert.equal(price(initial), 1200);
  assert.equal(price({ ...initial, day: 3, hours: 2 }), 3200);
});
test("Нет свободных дорожек в 22 часа", () =>
  assert.ok(
    [...lanes(1), ...lanes(2)].every((l) =>
      availability(l, { ...initial, hour: 22 }, []),
    ),
  ));
import { checkContact } from "./contact.ts";
test("Имя и телефон обязательны", () => {
  for (const bad of ["", "  ", "123", "-", "А1"])
    assert.ok(checkContact(bad, "").nameError);
  for (const bad of [
    "",
    "123456789",
    "+7 123",
    "61234567890",
    "89990a000000",
    "+7000000000",
  ])
    assert.ok(checkContact("Анна", bad).phoneError);
});
test("Контакты нормализуются, полный телефон не сохраняется", () => {
  for (const phone of ["+7 (900) 000-12-34", "8 900 000 12 34", "9000001234"]) {
    const check = checkContact("  Анна-Мария  ", phone);
    assert.equal(check.phoneError + check.nameError, "");
    assert.deepEqual(check.guest, { name: "Анна-Мария", phoneEnd: "1234" });
  }
});
