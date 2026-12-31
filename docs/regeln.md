# Umsetzung der Kniffel-Regeln

Die App zählt die Punkte nach der gebräuchlichen Standardwertung von Kniffel. Sie rechnet nicht mit den Würfeln, sondern wertet die fünf gewählten Augenzahlen je Zug aus. Die Entscheidungen unten sind bewusst getroffen. Wo Hausregeln oder Varianten abweichen, steht es hier.

## Spieler und Ablauf

- **1 bis 6 Spieler**, auch allein spielbar. Die Grenze 6 ist ein üblicher Richtwert, kein technischer Zwang.
- **13 Runden.** Jeder Spieler trägt in jeder Runde genau ein Feld ein. Gespielt wird im Uhrzeigersinn, also in der Reihenfolge der Namen.
- **Kein Ziel.** Das Spiel endet nach 13 Runden. Eine Zielauswahl gibt es deshalb nicht.
- **Ein Zug**: fünf Augenzahlen wählen, ein offenes Feld wählen, eintragen. Die Punkte berechnet die App aus den Würfeln.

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

Ein weiterer Kniffel bringt **100 Punkte** Bonus, aber nur, wenn das Feld Kniffel bereits **50 Punkte** hat. Hat es 0 Punkte, weil es gestrichen wurde, gibt es keinen Bonus und auch keine Joker-Regel.

Bei einem Bonus-Kniffel gilt die Joker-Regel in dieser Reihenfolge:

1. Ist das **passende Oberfeld** frei (zum Beispiel Vierer bei vier Vieren), muss der Zug dort stehen. Er ergibt die Augen des Oberfeldes, also 20.
2. Ist es belegt, darf der Zug in **jedem freien Unterfeld** stehen. Dabei gelten die Joker-Werte: Full House 25, Kleine Straße 30, Große Straße 40. Dreierpasch, Viererpasch und Chance zählen die Augensumme (bei fünf gleichen Würfeln ist das immer ein Treffer).
3. Sind auch die Unterfelder belegt, muss der Zug in einem freien Oberfeld mit **0 Punkten** stehen.

Der Bonus von 100 kommt in jedem Fall dazu, egal in welches Feld der Kniffel geht.

**Offener Punkt:** Diese Joker-Regel ist die verbreitete Standardvariante. Einzelne Ausgaben und Hausregeln weichen davon ab, zum Beispiel bei der Frage, ob Joker-Werte auch im Oberen Teil gelten. Die App folgt der Standardvariante. Abweichende Hausregeln lassen sich nur durch Anpassung von `js/game.js` abbilden.

## Gleichstand

Bei gleichem Endstand teilen sich die Spieler den Platz. Zwei Gewinner auf Platz 1 werden als **Gleichstand an der Spitze** angezeigt. Es gibt kein Stechen.

## Endstand

Nach 13 Runden je Spieler steht der Endstand: Oberer Teil, Bonus, Unterer Teil, Kniffel-Bonus und Gesamt. Die Rangliste ist nach Gesamt sortiert.

## Bekannte Grenzen dieser Umsetzung

- **Nur der letzte Zug lässt sich zurücknehmen.** Ältere Einträge kann man nicht einzeln korrigieren. Wer früher falsch eingetragen hat, muss den Stand mit „Letzte Aktion“ bis zu der Stelle zurücknehmen oder neu beginnen.
- **Würfel sind Pflicht.** Die Punkte und die Joker-Regel brauchen die fünf Augenzahlen. Man kann keine Punkte ohne Würfel eintragen.
