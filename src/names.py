"""Transfermarkt kulüp adlarını okunur, yaygın kullanılan hallerine çevirir."""

import re

CLUB_NAMES = {
    # Süper Lig
    "Beşiktaş Jimnastik Kulübü": "Beşiktaş",
    "Fenerbahce": "Fenerbahçe",
    "Basaksehir FK": "Başakşehir",
    "Kasimpasa": "Kasımpaşa",
    "Caykur Rizespor": "Çaykur Rizespor",
    "Gençlerbirliği Spor Kulübü": "Gençlerbirliği",
    "Balikesirspor": "Balıkesirspor",
    "Elazigspor": "Elazığspor",
    "Eskisehirspor": "Eskişehirspor",
    "Istanbulspor": "İstanbulspor",
    "Kardemir Karabükspor": "Karabükspor",
    "Erzurumspor FK": "Erzurumspor",
    "Mersin Talimyurdu SK": "Mersin İdmanyurdu",
    "MKE Ankaragücü": "Ankaragücü",
    "Altay SK": "Altay",
    "Gaziantepspor": "Gaziantepspor",
    # Portekiz
    "CF União Madeira": "União Madeira",
    "Desportivo Aves": "Desportivo Aves",
    "Vitória Guimarães SC": "Vitória Guimarães",
    "Vitória Setúbal FC": "Vitória Setúbal",
    "GD Estoril Praia": "Estoril",
    "CF Os Belenenses": "Belenenses",
    "Avs Futebol": "AVS",
    # İtalya
    "Associazione Sportiva Roma": "AS Roma",
    "Società Sportiva Lazio S.p.A.": "Lazio",
    "Bologna Football Club 1909": "Bologna",
    "Inter Milan": "Inter",
    "Juventus FC": "Juventus",
    "SSC Napoli": "Napoli",
    "ACF Fiorentina": "Fiorentina",
    "Atalanta BC": "Atalanta",
    "Parma Calcio 1913": "Parma",
    "Pisa Sporting Club": "Pisa",
    "US Salernitana 1919": "Salernitana",
    "US Livorno 1915": "Livorno",
    "Delfino Pescara 1936": "Pescara",
    # Almanya
    "1. Fußballclub Heidenheim 1846": "1. FC Heidenheim",
    "1.FC Köln": "1. FC Köln",
    "1.FC Nuremberg": "1. FC Nürnberg",
    "1.FC Union Berlin": "Union Berlin",
    "1.FSV Mainz 05": "Mainz 05",
    "Bayern Munich": "Bayern München",
    "Bayer 04 Leverkusen": "Bayer Leverkusen",
    "TSG 1899 Hoffenheim": "Hoffenheim",
    "SV Werder Bremen": "Werder Bremen",
    "FC Schalke 04": "Schalke 04",
    # İspanya
    "RCD Espanyol Barcelona": "Espanyol",
    "Real Betis Balompié": "Real Betis",
    "Atlético de Madrid": "Atlético Madrid",
    # Fransa
    "Paris Saint-Germain": "PSG",
    "Olympique Marseille": "Marseille",
    "Olympique Lyon": "Lyon",
    "FC Girondins Bordeaux": "Bordeaux",
    "Thonon Évian Grand Genève FC": "Évian TG",
}

_SUFFIX = re.compile(r"\s*\(\s*-\s*\d{4}\s*\)\s*$")


def clean_club(name: str) -> str:
    if not isinstance(name, str):
        return name
    base = _SUFFIX.sub("", name).strip()  # "Gaziantepspor (- 2020)" -> "Gaziantepspor"
    return CLUB_NAMES.get(base, base)
