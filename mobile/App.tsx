import React, { useEffect, useRef, useState } from "react";
import {
  BackHandler,
  TextInput,
  Keyboard,
  Image,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Storage from "@react-native-async-storage/async-storage";
import QRCode from "react-native-qrcode-svg";
import {
  initial,
  dates,
  lanes,
  availability,
  price,
  floor,
  type Booking,
} from "./booking";

import { LaneMap } from "./LaneMap";
import { checkContact } from "./contact";
const key = "strike-bookings-v1";
const orange = "#ff9e00",
  ink = "#1b2125";
const picture = require("./luna.png");
type Page = "home" | "map" | "review" | "ticket" | "list" | "cancel" | "info";
const parents: Partial<Record<Page, Page>> = {
  map: "home",
  review: "map",
  ticket: "list",
  cancel: "ticket",
  list: "home",
  info: "home",
};
const money = (n: number) =>
  Math.floor(n / 1000) + " " + String(n % 1000).padStart(3, "0") + " ₽";
function Header({ text }: { text: string }) {
  return <Text style={s.heading}>{text}</Text>;
}
function Button({
  label,
  action,
  selected = false,
  disabled = false,
  primary = false,
  small = false,
}: {
  label: string;
  action: () => void;
  selected?: boolean;
  disabled?: boolean;
  primary?: boolean;
  small?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={action}
      style={({ pressed }) => [
        s.button,
        (selected || primary) && s.active,
        primary && { minHeight: 50 },
        disabled && s.disabled,
        pressed && { opacity: 0.6 },
      ]}
    >
      <Text
        style={[
          s.center,
          {
            fontSize: small ? 13 : primary ? 18 : 16,
            color: disabled ? "#65696c" : ink,
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}
function Summary({ item }: { item: Booking }) {
  return (
    <View style={s.summary}>
      <Text style={s.bold}>
        {16 + item.day} декабря · {item.hour}:00 – {item.hour + item.hours}:00
      </Text>
      <Text style={s.body}>
        {floor(item.lane)} этаж · Дорожка №{item.lane}
      </Text>
      <Text style={s.body}>
        Гостей — {item.guests} · {money(price(item))}
      </Text>
    </View>
  );
}
function Counter({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <View style={s.flex}>
      <Text style={s.body}>{label}</Text>
      <View style={[s.row, { marginTop: 6, alignItems: "center" }]}>
        <Button
          label="−"
          action={() => onChange(value - 1)}
          disabled={value <= 1}
        />
        <Text style={[s.center, s.flex]}>
          {value}
          {max === 2 ? " ч" : ""}
        </Text>
        <Button
          label="+"
          action={() => onChange(value + 1)}
          disabled={value >= max}
        />
      </View>
    </View>
  );
}
export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: "white" }}>
        <StatusBar barStyle="dark-content" />
        <Strike />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
function Strike() {
  const [page, setPage] = useState<Page>("home");
  const [slot, update] = useState(initial);
  const [level, setLevel] = useState(1),
    [lane, select] = useState(0);
  const [tickets, setTickets] = useState<Booking[]>([]);
  const [id, open] = useState(0),
    [message, notify] = useState("");
  const [ready, setReady] = useState(false),
    [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const [width, resize] = useState(0);
  const [name, setName] = useState(""),
    [phone, setPhone] = useState(""),
    [submitted, submit] = useState(false);
  const contact = checkContact(name, phone);
  function clearContact() {
    setName("");
    setPhone("");
    submit(false);
  }
  const back = parents[page];
  function go(next: Page) {
    if (!lock.current) {
      notify("");
      Keyboard.dismiss();
      if (next === "home" || next === "list" || next === "info") clearContact();
      setPage(next);
    }
  }
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!back) return false;
      go(back);
      return true;
    });
    return () => sub.remove();
  }, [back]);
  async function load() {
    try {
      const data = JSON.parse((await Storage.getItem(key)) ?? "[]");
      if (!Array.isArray(data)) throw Error();
      setTickets(data);
      setReady(true);
      notify("");
    } catch {
      notify("Не удалось открыть список броней. Повторите попытку.");
    }
  }
  useEffect(() => {
    void load();
  }, []);
  const current = tickets.find((t) => t.id === id);
  const draft: Booking = {
    ...slot,
    lane,
    id: 1001 + tickets.length,
    cancelled: false,
  };
  const count = (l: number) =>
    lanes(l).filter((k) => !availability(k, slot, tickets)).length;
  async function save(cancel: boolean) {
    if (lock.current) return;
    Keyboard.dismiss();
    if (!cancel) {
      submit(true);
      if (contact.nameError || contact.phoneError) return;
    }
    lock.current = true;
    setSaving(true);
    try {
      const latest: Booking[] = JSON.parse(
        (await Storage.getItem(key)) ?? "[]",
      );
      if (!cancel && availability(lane, slot, latest)) {
        setTickets(latest);
        select(0);
        setPage("map");
        notify("Эта дорожка уже занята. Выберите другую.");
        return;
      }
      const next = { ...draft, guest: contact.guest, id: 1001 + latest.length };
      const data = cancel
        ? latest.map((t) => (t.id === id ? { ...t, cancelled: true } : t))
        : [next, ...latest];
      await Storage.setItem(key, JSON.stringify(data));
      setTickets(data);
      if (!cancel) {
        open(next.id);
        clearContact();
      }
      notify("");
      setPage("ticket");
    } catch {
      notify("Бронь не удалось сохранить. Повторите попытку.");
    } finally {
      lock.current = false;
      setSaving(false);
    }
  }
  if (!ready)
    return (
      <View style={s.page}>
        <Text style={s.body}>{message || "Загрузка…"}</Text>
        {!!message && <Button label="Повторить" action={load} />}
      </View>
    );
  return (
    <View style={s.frame}>
      <View style={s.top}>
        {back && (
          <Pressable onPress={() => go(back)} style={s.back}>
            <Text style={s.body}>‹ Назад</Text>
          </Pressable>
        )}
        <View style={{ width: 124, height: 55, overflow: "hidden" }}>
          <Image
            source={picture}
            style={{ width: 330, height: 714, left: -103 }}
          />
        </View>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        key={page}
        contentContainerStyle={{ paddingBottom: 18 }}
      >
        {page === "home" && (
          <View
            onLayout={(e) => resize(e.nativeEvent.layout.width)}
            style={{ overflow: "hidden", aspectRatio: 2.55 }}
          >
            <Image
              source={picture}
              style={{ width, height: width * 2.164, top: -width * 0.19 }}
            />
          </View>
        )}
        <View style={s.page}>
          {!!message && (
            <Text accessibilityRole="alert" style={s.alert}>
              {message}
            </Text>
          )}
          {page === "home" && (
            <>
              <View>
                <Header text="Бронирование дорожки" />
                <Text style={s.body}>ЛУНА · Екатеринбург</Text>
              </View>
              <View style={s.row}>
                {dates.map((d, i) => (
                  <View key={d} style={s.flex}>
                    <Button
                      small
                      label={d + "\nдек."}
                      action={() => update({ ...slot, day: i })}
                      selected={slot.day === i}
                    />
                  </View>
                ))}
              </View>
              <View style={[s.row, { gap: 18 }]}>
                <Counter
                  label="Гости"
                  value={slot.guests}
                  max={6}
                  onChange={(guests) => update({ ...slot, guests })}
                />
                <Counter
                  label="Длительность"
                  value={slot.hours}
                  max={2}
                  onChange={(hours) =>
                    update({
                      ...slot,
                      hours,
                      hour: Math.min(slot.hour, 23 - hours),
                    })
                  }
                />
              </View>
              <Text style={s.body}>Вечерние сеансы</Text>
              <View style={s.row}>
                {Array.from({ length: 7 - slot.hours }, (_, i) => 17 + i).map(
                  (hour) => (
                    <View key={hour} style={s.flex}>
                      <Button
                        small
                        selected={slot.hour === hour}
                        label={hour + ":00"}
                        action={() => update({ ...slot, hour })}
                      />
                    </View>
                  ),
                )}
              </View>
              {[1, 2].map((l) => (
                <View key={l}>
                  <Text style={s.body}>
                    <Text style={s.bold}>{l} этаж </Text>
                    {count(l)} из {lanes(l).length} свободно
                  </Text>
                  <View style={s.bar}>
                    <View
                      style={{
                        backgroundColor: orange,
                        height: 6,
                        width: ((100 * count(l)) / lanes(l).length +
                          "%") as `${number}%`,
                      }}
                    />
                  </View>
                </View>
              ))}
              {count(1) + count(2) === 0 && (
                <Text style={s.alert}>
                  Подходящих дорожек нет. Измените дату или время.
                </Text>
              )}
              <Button
                primary
                label="Выбрать дорожку"
                disabled={!count(1) && !count(2)}
                action={() => {
                  select(0);
                  setLevel(count(1) ? 1 : 2);
                  go("map");
                }}
              />
            </>
          )}
          {page === "map" && (
            <>
              <Header text="Выберите дорожку" />
              <Text style={s.body}>
                {16 + slot.day} декабря · {slot.hour}:00 –{" "}
                {slot.hour + slot.hours}:00 · Гостей — {slot.guests}
              </Text>
              <View style={s.row}>
                {[1, 2].map((l) => (
                  <View key={l} style={s.flex}>
                    <Button
                      selected={level === l}
                      label={l + " этаж · " + count(l) + " своб."}
                      action={() => {
                        select(0);
                        setLevel(l);
                      }}
                    />
                  </View>
                ))}
              </View>
              <LaneMap
                level={level}
                slot={slot}
                lane={lane}
                tickets={tickets}
                select={select}
              />
              <Text style={s.body}>
                {count(level)
                  ? lane
                    ? "Дорожка №" +
                      lane +
                      " · " +
                      slot.hour +
                      ":00 – " +
                      (slot.hour + slot.hours) +
                      ":00"
                    : "Выберите свободную дорожку"
                  : "Смените этаж или время."}
              </Text>
              <Text style={s.bold}>
                Итого за дорожку · {money(price(slot))}
              </Text>
              <Button
                primary
                label="Продолжить"
                disabled={!lane}
                action={() => go("review")}
              />
            </>
          )}
          {page === "review" && (
            <>
              <Header text="Проверьте бронь" />
              <Summary item={draft} />
              <View style={{ gap: 6 }}>
                <Text style={s.bold}>Имя</Text>
                <TextInput
                  style={s.field}
                  accessibilityLabel="Имя"
                  placeholder="Например, Тимофей"
                  placeholderTextColor="#73777c"
                  maxLength={60}
                  value={name}
                  onChangeText={setName}
                  autoCapitalize="words"
                />
                {submitted && !!contact.nameError && (
                  <Text accessibilityRole="alert" style={s.alert}>
                    {contact.nameError}
                  </Text>
                )}
              </View>
              <View style={{ gap: 6 }}>
                <Text style={s.bold}>Телефон</Text>
                <TextInput
                  style={s.field}
                  accessibilityLabel="Телефон"
                  placeholder="+7 (___) ___-__-__"
                  placeholderTextColor="#73777c"
                  maxLength={24}
                  keyboardType="phone-pad"
                  value={phone}
                  onChangeText={setPhone}
                />
                {submitted && !!contact.phoneError && (
                  <Text accessibilityRole="alert" style={s.alert}>
                    {contact.phoneError}
                  </Text>
                )}
              </View>
              <Text style={s.body}>
                Оплата в центре. Для демонстрации используйте вымышленные
                данные. На устройстве останутся имя и последние четыре цифры
                номера.
              </Text>
              <Button
                primary
                label="Подтвердить бронь"
                disabled={saving}
                action={() => save(false)}
              />
            </>
          )}
          {page === "ticket" && current && (
            <>
              <Header
                text={
                  current.cancelled ? "Бронь отменена" : "Бронь подтверждена"
                }
              />
              <Summary item={current} />
              {current.guest && (
                <Text style={s.body}>
                  {current.guest.name} · Телефон •••• {current.guest.phoneEnd}
                </Text>
              )}
              {!current.cancelled && (
                <View style={{ alignSelf: "center", padding: 16 }}>
                  <QRCode value={"DEMO-LUNA-" + id} size={160} />
                </View>
              )}
              <Text style={s.center}>№ L-{id}</Text>
              <Text style={s.body}>Учебный билет · В центре не действует</Text>
              <Button primary label="К моим броням" action={() => go("list")} />
              {!current.cancelled && (
                <Button label="Отменить бронь" action={() => go("cancel")} />
              )}
            </>
          )}
          {page === "cancel" && current && (
            <>
              <Header text="Отменить бронь?" />
              <Summary item={current} />
              <Text style={s.body}>
                Дорожка снова станет доступна для бронирования.
              </Text>
              <Button
                primary
                disabled={saving}
                label="Да, отменить"
                action={() => save(true)}
              />
              <Button label="Оставить бронь" action={() => go("ticket")} />
            </>
          )}
          {page === "list" && (
            <>
              <Header text="Мои брони" />
              {tickets.length === 0 && (
                <Text style={s.body}>
                  Броней пока нет. Выберите дату и время первой игры.
                </Text>
              )}
              {tickets.map((t) => (
                <Pressable
                  accessibilityRole="button"
                  key={t.id}
                  onPress={() => {
                    open(t.id);
                    go("ticket");
                  }}
                >
                  <Text style={s.bold}>
                    № L-{t.id} · {t.cancelled ? "Отменена" : "Подтверждена"} ›
                  </Text>
                  <Summary item={t} />
                </Pressable>
              ))}
              <Button primary label="Новая бронь" action={() => go("home")} />
            </>
          )}
          {page === "info" && (
            <>
              <Header text="РЦ «ЛУНА»" />
              <Text style={s.body}>
                Екатеринбург, Сибирский тракт, 34Б{"\n"}Ежедневно с 10:00 до
                23:00{"\n"}+7 (343) 300-83-33
              </Text>
              <Text style={s.bold}>Первый этаж</Text>
              <Text style={s.body}>8 дорожек до 4 гостей и 8 до 6 гостей.</Text>
              <Text style={s.bold}>Второй этаж</Text>
              <Text style={s.body}>6 дорожек до 6 гостей каждая.</Text>
              <Text style={s.bold}>Тарифы</Text>
              <Text style={s.body}>
                Будни (пн-пт) — 1 200 ₽ в час{"\n"}Выходные и праздничные дни —
                1 600 ₽ в час
              </Text>
              <Text style={s.body}>
                Демонстрация вечерних сеансов на 16–20 декабря 2026 года.
                Расписание, номера дорожек и цены условные. Брони сохраняются на
                устройстве.
              </Text>
              <Button primary label="Выбрать время" action={() => go("home")} />
            </>
          )}
        </View>
      </ScrollView>
      <View style={s.nav}>
        {(["home", "list", "info"] as const).map((p, i) => {
          const active =
            (["home", "map", "review"].includes(page)
              ? "home"
              : page === "info"
                ? "info"
                : "list") === p;
          return (
            <Pressable
              key={p}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[s.tab, active && { borderColor: orange }]}
              onPress={() => go(p)}
            >
              <Text
                style={[
                  s.center,
                  { fontSize: 15, color: active ? "#994300" : ink },
                ]}
              >
                {["Главная", "Мои брони", "О центре"][i]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  field: {
    borderWidth: 1,
    borderRadius: 7,
    borderColor: "#9a9ea2",
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 17,
    color: ink,
  },
  flex: { flex: 1 },
  frame: { width: "100%", maxWidth: 540, alignSelf: "center", flex: 1 },
  top: {
    alignItems: "center",
    borderBottomColor: orange,
    borderBottomWidth: 4,
  },
  back: { position: "absolute", left: 0, padding: 15 },
  page: { padding: 16, gap: 16 },
  row: { flexDirection: "row", gap: 5 },
  heading: {
    fontSize: 24,
    color: ink,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: -0.65,
  },
  bold: { fontSize: 18, color: ink, fontWeight: "700" },
  body: { fontSize: 16, lineHeight: 23, color: ink },
  center: { textAlign: "center", fontWeight: "700", color: ink, fontSize: 18 },
  button: {
    minWidth: 40,
    minHeight: 44,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#6d7476",
    justifyContent: "center",
    paddingVertical: 9,
  },
  active: { backgroundColor: orange, borderColor: orange },
  disabled: { backgroundColor: "#eee", borderColor: "#eee" },
  bar: { height: 6, marginTop: 6, backgroundColor: "#e4e4e4" },
  summary: {
    gap: 8,
    backgroundColor: "#fff5e4",
    borderLeftWidth: 4,
    borderColor: orange,
    padding: 16,
    marginTop: 6,
  },
  alert: { color: "#9f3700", fontSize: 16 },
  nav: { flexDirection: "row", borderTopColor: "#eee", borderTopWidth: 1 },
  tab: {
    flex: 1,
    borderTopWidth: 3,
    borderColor: "transparent",
    paddingVertical: 14,
  },
});
