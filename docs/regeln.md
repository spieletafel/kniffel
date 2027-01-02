# Umsetzung der Kniffel-Regeln

Die App zählt die Punkte nach der gebräuchlichen Standardwertung von Kniffel. Sie rechnet nicht mit den Würfeln, sondern wertet die fünf gewählten Augenzahlen je Zug aus. Die Entscheidungen unten sind bewusst getroffen. Wo Hausregeln oder Varianten abweichen, steht es hier.

## Spieler und Ablauf

- **1 bis 6 Spieler**, auch allein spielbar. Die Grenze 6 ist ein üblicher Richtwert, kein technischer Zwang.
- **13 Runden.** Jeder Spieler trägt in jeder Runde genau ein Feld ein. Gespielt wird im Uhrzeigersinn, also in der Reihenfolge der Namen.
- **Kein Ziel.** Das Spiel endet nach 13 Runden. Eine Zielauswahl gibt es deshalb nicht.
- **Ein Zug**: Ein freies Feld des Spielers am Zug antippen. Im Dialog die Würfel wählen oder die Punkte direkt eintippen. Der Wurf bleibt für den Zug erhalten, bis eingetragen oder gelöscht wird.

## Die 13 Felder

| Feld | Bedingung | Punkte |
| --- | --- | --- |
| Einser bis Sechser | Anzahl der jeweiligen Augenzahl | Anzahl × Augenzahl (0 bis 30) |
| Dreierpasch | mindestens drei gleiche Würfel | Augensumme aller fünf |
| Viererpasch | mindestens vier gleiche Würfel | Augensumme aller fünf |
| Full House | genau drei gleiche und zwei weitere gleiche | 25 |
| Kleine Straße | vier Augen in Folge, zum Beispiel 1-2-3-4 | 30 |
| Große Straße | fünf Augen in Folge | 40 |
| Kniffel | alle fünf Würfel gleich | 50 |
| Chance | beliebig | Augensumme aller fünf |

Ein Feld, das nicht zutrifft, ergibt 0 Punkte. Es ist trotzdem ein Eintrag und kann so gestrichen werden.

Ein Full House zählt nur mit genau 3 + 2. Fünf gleiche Würfel gelten nicht als Full House. Das regelt erst die Joker-Regel.

## Oberer Bonus

Die Summe der Oberen Felder (Einser bis Sechser) ergibt bei **63 Punkten oder mehr** einen Bonus von **35 Punkten**. Die App zeigt den Stand bis zur Grenze an.

## Kniffel-Bonus und Joker-Regel

**Quelle:** Spielanleitung von Schmidt Spiele, Abschnitt „Zweiter, dritter usw. Kniffel“ ([Reise-Kniffel, Art. 49091](https://www.schmidtspiele.de/files/Produkte/4/49091%20-%20Reise-Kniffel/49091_Reise-Kniffel_DE.pdf)).

Die Höhe des Bonus ist beim Start wählbar und wird mit dem Spiel gespeichert:

- **50 (Anleitung, Standard):** Ist das passende Zahlenfeld noch frei, gibt es 50 Zusatzpunkte und der Wurf steht im Zahlenfeld. Ist es belegt, zählt der Wurf als Joker im unteren Teil, ohne Bonus.
- **100 (Variante):** Jeder weitere Kniffel bringt 100 Punkte, auch als Joker. Das entspricht den Yahtzee-Regeln. Spiele aus älteren Versionen der App laufen mit dieser Variante weiter.

Beides gilt nur, wenn das Feld Kniffel bereits **50 Punkte** hat. Hat es 0 Punkte, weil es gestrichen wurde, gibt es keinen Bonus und auch keine Joker-Regel. Die Anleitung spricht nur von einem „Eintrag“ im Kniffelfeld und lässt diesen Fall offen.

Bei einem weiteren Kniffel gilt die Joker-Regel in dieser Reihenfolge:

1. Ist das **passende Oberfeld** frei (zum Beispiel Vierer bei fünf Vieren), muss der Zug dort stehen. Er ergibt die Augen des Oberfeldes, also 20.
2. Ist es belegt, darf der Zug in **jedem freien Unterfeld** stehen. Dabei gelten die Joker-Werte: Full House 25, Kleine Straße 30, Große Straße 40. Dreierpasch, Viererpasch und Chance zählen die Augensumme (bei fünf gleichen Würfeln ist das immer ein Treffer).
3. Sind auch die Unterfelder belegt, muss der Zug in einem freien Oberfeld mit **0 Punkten** stehen.

Diese Reihenfolge gilt bei beiden Bonus-Varianten.

## Eintragen: Würfel oder Direkteingabe

- **Mit Würfeln:** Die fünf Augen werden in der Matrix gewählt. Die App berechnet die Punkte und wendet die Joker-Regel an. Eingetragen wird der berechnete Wert oder **Streichen** (0 Punkte).
- **Direkteingabe ohne Würfel:** Die Punkte lassen sich oben im Dialog per Zahlenblock eintippen, zum Beispiel wenn die Würfel schon weg sind oder bei einer Hausregel.
- **Nur mögliche Werte:** Eingetragen werden kann nur, was das Feld mit irgendeinem Wurf erreichen kann. Dreier ist also 0, 3, 6, 9, 12 oder 15, Full House 0 oder 25, Kniffel 0 oder 50. Andere Werte weist der Dialog mit einem Hinweis und der Liste der möglichen Werte ab. Gestrichen wird mit 0, das ist für jedes Feld erlaubt, auch für Chance.
- **Ohne Würfel** gilt keine Joker-Regel. Den Kniffel-Bonus setzt man dann mit dem Schalter „Kniffel-Bonus“. Er erscheint nur, wenn das Kniffel-Feld 50 Punkte hat, und nach der Anleitung nur bei den Zahlenfeldern.

## Gleichstand

Bei gleichem Endstand teilen sich die Spieler den Platz. Zwei Gewinner auf Platz 1 werden als **Gleichstand an der Spitze** angezeigt. Es gibt kein Stechen.

## Endstand

Nach 13 Runden je Spieler steht der Endstand: Oberer Teil, Bonus, Unterer Teil, Kniffel-Bonus und Gesamt. Die Rangliste ist nach Gesamt sortiert.

## Bekannte Grenzen dieser Umsetzung

- **Nur der letzte Zug lässt sich zurücknehmen.** Ältere Einträge kann man nicht einzeln korrigieren. Wer früher falsch eingetragen hat, muss den Stand mit „Letzte Aktion“ bis zu der Stelle zurücknehmen oder neu beginnen.
- **Direkteingabe ohne Würfel prüft keine Joker-Regel.** Der Kniffel-Bonus und die Sperre der Felder hängen dann an der eigenen Eingabe. Nur die Möglichkeit des Wertes wird geprüft.
