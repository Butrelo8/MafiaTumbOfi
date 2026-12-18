"""Small local bake lift around the G63's console controls."""
import numpy as np


def levantar_consola(pos, rgb, centro, cantidad=0.006):
    """Lift only the baked trim near the screen, fading out across a compact ellipsoid."""
    radios = np.array([0.64, 0.42, 0.52], dtype=np.float32)
    distancia = np.sqrt((((pos - centro) / radios) ** 2).sum(axis=1))
    peso = np.clip((1.0 - distancia) / 0.25, 0, 1)
    peso = peso * peso * (3 - 2 * peso)
    return rgb + peso[:, None] * cantidad, peso
