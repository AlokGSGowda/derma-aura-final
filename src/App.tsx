import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type TouchEvent,
} from "react"

import { Icon, Button, type UIProduct } from "./storefront"
import {
  ConcernsPage,
  ProductDetailPage,
  BagPage,
  OrdersPage,
  AuthPage,
  readRoute,
  readProductSlug,
  type Route,
} from "./StorePages"
import { useAuth } from "@/store/auth-context"
import { useCart } from "@/store/cart-context"
import {
  getFeaturedProducts,
  getProductVariants,
  getProducts,
} from "@/services/products"
import { adaptProducts } from "@/lib/product-adapter"
import {
  createCodOrder,
  createRazorpayOrder,
  openRazorpayCheckout,
  verifyRazorpayPayment,
  type AppliedCoupon,
  type CheckoutMethod,
  type ShippingAddress,
} from "@/services/razorpay"
import type { ProductVariant } from "@/lib/types"
import "./pages.css"

const reviews = [
  {
    quote:
      "My skin has never felt this happy. The Vitamin C serum is officially my morning non-negotiable.",
    name: "Ananya S.",
    city: "Mumbai",
    initials: "AS",
    color: "#9c715a",
  },
  {
    quote:
      "Finally, skincare that does what it says. Simple ingredients, real results. My glow is back!",
    name: "Priya M.",
    city: "Bengaluru",
    initials: "PM",
    color: "#87927c",
  },
  {
    quote:
      "The routine combo made skincare so easy. Even my mum asked what I’ve been using!",
    name: "Riya K.",
    city: "New Delhi",
    initials: "RK",
    color: "#b88769",
  },
  {
    quote:
      "Lightweight, gentle, and perfect for my sensitive skin. I’m already on my third bottle.",
    name: "Meera P.",
    city: "Pune",
    initials: "MP",
    color: "#a19080",
  },
]

const CONTACT_NUMBERS = [
  { label: "+91 8105241814", href: "tel:+918105241814" },
  { label: "+91 9448570617", href: "tel:+919448570617" },
] as const

function isMatchingOfferProduct(productName: string, targetName: string) {
  const normalize = (name: string) =>
    name.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/melaaura/g, "melaura")
  const product = normalize(productName)
  const target = normalize(targetName)

  if (!target) return false
  if (target.includes("aurashield")) return product.includes("aurashield")
  if (target.includes("ceraaura")) return product.includes("ceraaura")
  if (target.includes("melaura")) {
    return product.includes("melaura") && product.includes("pigmentation")
  }
  if (target.includes("sunscreen")) return product.includes("sunscreen")
  if (target.includes("moisturizer")) return product.includes("moisturiz")
  if (target.includes("pigmentation")) return product.includes("pigmentation")
  return product.includes(target)
}

type BundleOffer = {
  id: string
  title: string
  productNames: string[]
  originalPrice: number
  offerPrice: number
  theme: "sun" | "glow"
  products: Array<{
    name: string
    image: string
    alt: string
    position: string
  }>
}

const BUNDLE_OFFERS: BundleOffer[] = [
  {
    id: "everyday-sun-hydration",
    title: "Everyday Sun & Hydration",
    productNames: ["Aura Shield Sunscreen", "Cera Aura Moisturizer"],
    originalPrice: 920,
    offerPrice: 849,
    theme: "sun",
    products: [
      {
        name: "Aura Shield Sunscreen",
        image: "/images/hero-products/aura-shield-sunscreen.webp",
        alt: "Derma Aura Aura Shield Sunscreen, SPF 50 PA+++",
        position: "aura-shield",
      },
      {
        name: "Cera Aura Moisturizer",
        image: "/images/hero-products/cera-aura-moisturizer.webp",
        alt: "Derma Aura Cera Aura Ceramide Moisturizer",
        position: "cera-aura",
      },
    ],
  },
  {
    id: "complete-glow-routine",
    title: "The Complete Glow Routine",
    productNames: [
      "Aura Shield Sunscreen",
      "Cera Aura Moisturizer",
      "Mela Aura Anti-Pigmentation Cream",
    ],
    originalPrice: 1300,
    offerPrice: 1199,
    theme: "glow",
    products: [
      {
        name: "Melaura Anti-Pigmentation Cream",
        image: "/images/hero-products/melaura-anti-pigmentation.webp",
        alt: "Derma Aura Melaura Anti-Pigmentation Cream",
        position: "melaura",
      },
      {
        name: "Aura Shield Sunscreen",
        image: "/images/hero-products/aura-shield-sunscreen.webp",
        alt: "Derma Aura Aura Shield Sunscreen, SPF 50 PA+++",
        position: "aura-shield",
      },
      {
        name: "Cera Aura Moisturizer",
        image: "/images/hero-products/cera-aura-moisturizer.webp",
        alt: "Derma Aura Cera Aura Ceramide Moisturizer",
        position: "cera-aura",
      },
    ],
  },
]

function PromotionalOfferCarousel({
  catalogueProducts,
  cartLoading,
  onAddOffer,
}: {
  catalogueProducts: UIProduct[]
  cartLoading: boolean
  onAddOffer: (productNames: string[]) => void
}) {
  const [activeSlide, setActiveSlide] = useState(0)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [interactionPaused, setInteractionPaused] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  )
  const interactionTimer = useRef<number | null>(null)
  const touchStartX = useRef<number | null>(null)

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)")
    const updatePreference = () => setReducedMotion(preference.matches)
    preference.addEventListener("change", updatePreference)
    return () => preference.removeEventListener("change", updatePreference)
  }, [])

  useEffect(() => {
    if (
      reducedMotion ||
      hovered ||
      focused ||
      interactionPaused
    ) {
      return
    }

    const timer = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % BUNDLE_OFFERS.length)
    }, 5000)
    return () => window.clearInterval(timer)
  }, [
    focused,
    hovered,
    interactionPaused,
    reducedMotion,
  ])

  useEffect(
    () => () => {
      if (interactionTimer.current !== null) {
        window.clearTimeout(interactionTimer.current)
      }
    },
    [],
  )

  function pauseForInteraction() {
    setInteractionPaused(true)
    if (interactionTimer.current !== null) {
      window.clearTimeout(interactionTimer.current)
    }
    interactionTimer.current = window.setTimeout(() => {
      setInteractionPaused(false)
      interactionTimer.current = null
    }, 5000)
  }

  function showSlide(index: number) {
    setActiveSlide((index + BUNDLE_OFFERS.length) % BUNDLE_OFFERS.length)
    pauseForInteraction()
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLElement>) {
    if (event.key === "ArrowLeft") {
      event.preventDefault()
      showSlide(activeSlide - 1)
    } else if (event.key === "ArrowRight") {
      event.preventDefault()
      showSlide(activeSlide + 1)
    }
  }

  function handleBlur(event: FocusEvent<HTMLElement>) {
    const nextTarget = event.relatedTarget
    if (!(nextTarget instanceof Node) || !event.currentTarget.contains(nextTarget)) {
      setFocused(false)
    }
  }

  function handleTouchStart(event: TouchEvent<HTMLElement>) {
    touchStartX.current = event.changedTouches[0]?.clientX ?? null
  }

  function handleTouchEnd(event: TouchEvent<HTMLElement>) {
    const startX = touchStartX.current
    const endX = event.changedTouches[0]?.clientX
    touchStartX.current = null
    if (startX === null || endX === undefined) return
    if (startX - endX > 45) showSlide(activeSlide + 1)
    else if (endX - startX > 45) showSlide(activeSlide - 1)
  }

  return (
    <section
      className="promo-offers section-shell"
      role="region"
      aria-label="Promotional bundle offers"
      aria-roledescription="carousel"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={handleBlur}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => {
        touchStartX.current = null
      }}
    >
      <div className="promo-offers-window">
        <div
          className="promo-offers-track"
          style={{ transform: `translateX(-${activeSlide * 100}%)` }}
          aria-live="off"
        >
          {BUNDLE_OFFERS.map((offer, index) => {
            const available = offer.productNames.every((name) => {
              const product = catalogueProducts.find((item) =>
                isMatchingOfferProduct(item.name, name),
              )
              return product?.variantId && (product.stockQuantity ?? 0) > 0
            })
            const active = activeSlide === index

            return (
              <article
                className={`offer-slide offer-slide--${offer.theme}`}
                key={offer.id}
                aria-hidden={!active}
                aria-roledescription="slide"
                aria-label={`${index + 1} of ${BUNDLE_OFFERS.length}: ${offer.title}`}
              >
                <div className="offer-copy">
                  <span className="offer-label">BUNDLE OFFER</span>
                  <h2>{offer.title}</h2>
                  <ul className="offer-product-list">
                    {offer.products.map((product) => (
                      <li key={product.position}>{product.name}</li>
                    ))}
                  </ul>
                  <div className="offer-price-line">
                    <del>₹{offer.originalPrice.toLocaleString("en-IN")}</del>
                    <strong>₹{offer.offerPrice.toLocaleString("en-IN")}</strong>
                    <span className="offer-savings">
                      Save ₹{(offer.originalPrice - offer.offerPrice).toLocaleString("en-IN")}
                    </span>
                  </div>
                  <div className="offer-delivery">
                    <Icon name="check" size={16} />
                    <span>Free delivery</span>
                  </div>
                  <button
                    className="offer-shop-button"
                    type="button"
                    disabled={!available || cartLoading}
                    tabIndex={active ? 0 : -1}
                    aria-label={`Shop now: ${offer.title}`}
                    onClick={() => {
                      pauseForInteraction()
                      onAddOffer(offer.productNames)
                    }}
                  >
                    SHOP NOW <Icon name="arrow" size={18} />
                  </button>
                </div>
                <div className="offer-stage">
                  <div className="offer-sunlight" aria-hidden="true" />
                  <div className="offer-podium" aria-hidden="true" />
                  {offer.products.map((product) => (
                    <img
                      className={`offer-product-image offer-product-image--${product.position}`}
                      key={product.position}
                      src={product.image}
                      alt={product.alt}
                      loading={index === 0 ? "eager" : "lazy"}
                      fetchPriority={index === 0 ? "high" : "auto"}
                      decoding="async"
                      draggable={false}
                    />
                  ))}
                </div>
              </article>
            )
          })}
        </div>
      </div>
      <button
        className="offer-carousel-arrow offer-carousel-arrow--previous"
        type="button"
        aria-label="Previous offer"
        onClick={() => showSlide(activeSlide - 1)}
      >
        <Icon name="arrow" size={18} />
      </button>
      <button
        className="offer-carousel-arrow offer-carousel-arrow--next"
        type="button"
        aria-label="Next offer"
        onClick={() => showSlide(activeSlide + 1)}
      >
        <Icon name="arrow" size={18} />
      </button>
      <div
        className={`offer-carousel-pagination offer-carousel-pagination--${BUNDLE_OFFERS[activeSlide].theme}`}
        role="group"
        aria-label="Choose an offer"
      >
        {BUNDLE_OFFERS.map((offer, index) => (
          <button
            key={offer.id}
            className={activeSlide === index ? "active" : ""}
            type="button"
            aria-label={`Show offer ${index + 1}: ${offer.title}`}
            aria-current={activeSlide === index ? "true" : undefined}
            onClick={() => showSlide(index)}
          />
        ))}
      </div>
    </section>
  )
}

const infoCopy: Record<string, string> = {
  "Our story":
    "Derma Aura was born from a vision to make a meaningful difference in the way people care for their skin. Rooted in dermatological science and inspired by the belief that healthy skin nurtures confidence, we strive to bring together innovation, quality, and care in every product we create. We believe skincare is more than treating a concern—it is about restoring comfort, embracing individuality, and helping people feel their best in their own skin. Every step of our journey reflects a simple promise: to care with purpose, innovate with passion, and inspire confidence that shines from within.\n\nDerma Aura — The science behind your glow.",
  Shipping:
    "Delivery is ₹50 on orders below ₹349 after discounts. Orders of ₹349 or more ship free.",
  Returns:
    "Your peace of mind matters. For this concept, unopened products are eligible for return within 7 days of delivery. No purchases are processed in this demo.",
  FAQ: "Start simple: cleanse, treat, moisturise, and protect. Introduce one active at a time, patch test before use, and wear SPF every morning.",
  "Checkout preview":
    "Checkout uses Razorpay. Test keys simulate payments; live keys charge real payments.",
}

function AboutPage() {
  return (
    <main className="store-page about-page">
      <div className="section-shell">
        <nav className="page-breadcrumb" aria-label="Breadcrumb">
          <a href="#/">Home</a>
          <span>/</span>
          <span aria-current="page">Our story</span>
        </nav>
        <header className="page-heading">
          <span className="eyebrow">THE DERMA AURA WAY</span>
          <h1>
            Beauty Beneath the <em>Surface.</em>
          </h1>
          <p>Thoughtful skincare for your everyday.</p>
        </header>
        <section className="about-story">
          <p>{infoCopy["Our story"]}</p>
          <a className="button" href="#/concerns">
            Discover our collection
          </a>
        </section>
      </div>
    </main>
  )
}

export default function App() {
  const [route, setRoute] = useState<Route>(readRoute)
  const [productSlug, setProductSlug] = useState(readProductSlug)
  const [coupon, setCoupon] = useState<AppliedCoupon | null>(null)
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [panel, setPanel] = useState<"search" | null>(null)
  const [menu, setMenu] = useState(false)
  const [query, setQuery] = useState("")
  const [notice, setNotice] = useState("")
  const [info, setInfo] = useState<string | null>(null)
  const [email, setEmail] = useState("")
  const [subscribed, setSubscribed] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [products, setProducts] = useState<UIProduct[]>([])
  const [catalogueProducts, setCatalogueProducts] = useState<UIProduct[]>([])
  const [productLoadError, setProductLoadError] = useState("")
  const [expandedProducts, setExpandedProducts] = useState<string[]>([])
  const [dataLoading, setDataLoading] = useState(true)
  const catalogueRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const dialogRef = useRef<HTMLElement>(null)

  const {
    user,
    signIn,
    signUp,
    signOut: authSignOut,
    passwordRecovery,
    requestPasswordReset,
    updatePassword,
  } = useAuth()
  const {
    cartId,
    loading: cartLoading,
    summary,
    addToCart,
    addToCartMany,
    setQuantity,
    removeItem,
    refresh: refreshCart,
  } = useCart()
  const count = summary?.itemCount ?? 0
  useEffect(() => {
    const syncRoute = () => {
      setRoute(readRoute())
      setProductSlug(readProductSlug())
      setMenu(false)
      setPanel(null)
      setInfo(null)
      if (window.location.hash.startsWith("#/")) {
        window.scrollTo({ top: 0, behavior: "instant" })
      } else {
        requestAnimationFrame(() =>
          document
            .getElementById(window.location.hash.slice(1))
            ?.scrollIntoView({ behavior: "smooth" }),
        )
      }
    }
    window.addEventListener("hashchange", syncRoute)
    return () => window.removeEventListener("hashchange", syncRoute)
  }, [])

  useEffect(() => {
    const titles = {
      home: "Skincare, with soul.",
      concerns: "Shop by skin concern",
      bag: "Your bag",
      orders: "My orders",
      "sign-in": "Sign in",
      product: "Product details",
      about: "Our story",
    }
    document.title = `derma aura — ${titles[route]}`
    if (route !== "home")
      document
        .querySelector<HTMLElement>("main h1")
        ?.focus({ preventScroll: true })
  }, [route])

  useEffect(() => {
    let mounted = true
    ;(async () => {
      try {
        const [featured, catalogue] = await Promise.all([
          getFeaturedProducts(8),
          getProducts(),
        ])
        if (!mounted) return
        setProducts(adaptProducts(featured))
        setCatalogueProducts(adaptProducts(catalogue))
      } catch (err) {
        console.error("Failed to load initial data", err)
        setProductLoadError(
          err instanceof Error
            ? err.message
            : "The product catalogue could not be loaded.",
        )
      } finally {
        if (mounted) setDataLoading(false)
      }
    })()
    return () => {
      mounted = false
    }
  }, [])

  function navigate(destination: string) {
    setMenu(false)
    setPanel(null)
    setInfo(null)
    window.location.hash = `/${destination}`
  }

  useEffect(() => {
    if (passwordRecovery) navigate("sign-in")
  }, [passwordRecovery])

  async function checkout(
    shippingAddress?: ShippingAddress,
    paymentMethod: CheckoutMethod = "razorpay",
  ) {
    if (!count || checkoutLoading) return
    if (!user) {
      navigate("sign-in?next=bag")
      return
    }
    if (!shippingAddress) {
      setNotice("Enter your delivery address to continue.")
      return
    }
    if (!cartId) {
      setNotice("Your bag is still loading. Please try again.")
      return
    }
    setCheckoutLoading(true)
    try {
      if (paymentMethod === "cod") {
        const result = await createCodOrder(cartId, coupon?.code ?? null, shippingAddress)
        setCoupon(null)
        let cartRefreshFailed = false
        try {
          await refreshCart()
        } catch (refreshError) {
          cartRefreshFailed = true
          console.error("COD order was placed, but the bag could not be refreshed.", refreshError)
        }
        const messages = ["Your COD order is placed. Please pay the courier when it arrives."]
        if (!result.cartCleared) messages.push("Your bag could not be cleared; please don’t place the same order again.")
        if (cartRefreshFailed) messages.push("The bag view may need a refresh.")
        if (result.shipmentPending) messages.push("Shiprocket shipment setup or pickup booking is still pending.")
        setNotice(messages.join(" "))
        navigate("orders")
        return
      }

      const order = await createRazorpayOrder(
        cartId,
        coupon?.code ?? null,
        shippingAddress,
      )
      const payment = await openRazorpayCheckout({
        order,
        customer: {
          name: user.full_name ?? undefined,
          email: user.email ?? undefined,
        },
      })
      const result = await verifyRazorpayPayment({ orderId: order.orderId, cartId, payment })
      await refreshCart()
      setCoupon(null)
      setNotice(result.shipmentPending
        ? "Payment successful. Your order is confirmed; Shiprocket shipment setup is still pending."
        : "Payment successful. Your order is confirmed and the Shiprocket shipment is booked.")
    } catch (err) {
      console.error("Checkout failed", err)
      setNotice(err instanceof Error ? err.message : "Checkout could not be completed. Please try again.")
    } finally {
      setCheckoutLoading(false)
    }
  }

  function navigateAfterAuth() {
    const next = new URLSearchParams(window.location.hash.split("?")[1]).get("next")
    if (next === "orders" || next === "bag") navigate(next)
  }

  async function completeSignIn(emailValue: string, password: string) {
    await signIn(emailValue, password)
    navigateAfterAuth()
  }

  async function completeSignUp(emailValue: string, password: string) {
    const hasSession = await signUp(emailValue, password)
    if (hasSession) navigate("home")
    return hasSession
  }

  function handleAuthSignOut() {
    authSignOut()
    setNotice("You’ve signed out.")
    navigate("sign-in")
  }

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 40)
    }
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(""), 3000)
    return () => clearTimeout(t)
  }, [notice])
  useEffect(() => {
    document.body.style.overflow = panel || info ? "hidden" : ""
    const previousFocus = document.activeElement as HTMLElement | null
    if (panel || info)
      dialogRef.current?.querySelector<HTMLElement>("button")?.focus()
    const focusTimer =
      panel === "search"
        ? setTimeout(() => searchRef.current?.focus(), 50)
        : undefined
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPanel(null)
        setInfo(null)
        setMenu(false)
      }
      if (e.key === "Tab" && dialogRef.current) {
        const controls = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            "button, input, a[href]",
          ),
        ).filter((el) => !el.hasAttribute("disabled"))
        const first = controls[0],
          last = controls[controls.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last?.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first?.focus()
        }
      }
    }
    window.addEventListener("keydown", close)
    return () => {
      clearTimeout(focusTimer)
      document.body.style.overflow = ""
      window.removeEventListener("keydown", close)
      previousFocus?.focus()
    }
  }, [panel, info])

  async function handleAddVariant(variantId: string, productName: string) {
    if (cartLoading) {
      setNotice("Your bag is still loading. Please try again.")
      return
    }
    try {
      await addToCart(variantId, 1)
      setNotice(`${productName} added to your bag`)
    } catch (error) {
      console.error("Could not add product to bag", error)
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not add this item to your bag. Please try again.",
      )
    }
  }
  async function handleAddOffer(productNames: string[]) {
    if (cartLoading) {
      setNotice("Your bag is still loading. Please try again.")
      return
    }

    const offerProducts = productNames.map((productName) =>
      catalogueProducts.find((product) =>
        isMatchingOfferProduct(product.name, productName),
      ),
    )
    if (offerProducts.some((product) => !product?.variantId)) {
      setNotice("One or more products in this offer are currently unavailable.")
      return
    }

    try {
      const matchedProducts = offerProducts.filter(
        (product): product is UIProduct =>
          product !== undefined && product.variantId !== null,
      )
      const activeVariants = await Promise.all(
        matchedProducts.map(async (product) => {
          const variants = await getProductVariants(product.id)
          return variants.find((variant) => variant.id === product.variantId)
        }),
      )
      const inStockVariants = activeVariants.filter(
        (variant): variant is ProductVariant =>
          variant !== undefined && variant.stock_quantity > 0,
      )
      if (inStockVariants.length !== matchedProducts.length) {
        setNotice("One or more products in this offer are currently unavailable.")
        return
      }

      await addToCartMany(
        inStockVariants.map((variant) => ({ variantId: variant.id })),
      )
      setNotice("Offer products added to your bag with the bundle discount.")
      navigate("bag")
    } catch (error) {
      console.error("Could not add offer products to bag", error)
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not add this offer to your bag. Please try again.",
      )
    }
  }
  async function handleAdd(p: UIProduct) {
    if (!p.variantId) {
      setNotice(`${p.name} is not available right now.`)
      return
    }
    await handleAddVariant(p.variantId, p.name)
  }
  function shop() {
    setMenu(false)
    if (route !== "home") navigate("concerns")
    else document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" })
  }
  function scrollCatalogue(direction: -1 | 1) {
    const catalogue = catalogueRef.current
    if (!catalogue) return
    catalogue.scrollBy({
      left: direction * catalogue.clientWidth * 0.8,
      behavior: "smooth",
    })
  }
  async function handleChangeQuantity(itemId: string, quantity: number) {
    await setQuantity(itemId, quantity)
  }

  const productCard = (p: UIProduct, duplicate = false) => {
    const expanded = expandedProducts.includes(p.id)
    const category = p.type.length <= 30 ? p.type : null
    const description =
      p.shortDescription ?? (p.type.length > 30 ? p.type : null)

    return (
      <article
        className={`product-card${expanded ? " is-expanded" : ""}`}
        key={`${p.id}-${duplicate}`}
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest("a, button")) {
            return
          }
          window.location.hash = `/product/${encodeURIComponent(p.slug)}`
        }}
      >
      <a
        tabIndex={duplicate ? -1 : undefined}
        className={`product-art art-${p.color}`}
        href={`#/product/${encodeURIComponent(p.slug)}`}
        aria-label={`View ${p.name}`}
      >
        {p.badge && (
          <span className={`badge ${p.badge === "New" ? "sage-badge" : ""}`}>
            {p.badge}
          </span>
        )}
        {p.prescriptionOnly && (
          <span className="prescription-ribbon">Prescription only</span>
        )}
        {p.imageUrl ? (
          <img className="product-photo" src={p.imageUrl} alt={p.name} />
        ) : (
          <span className="product-image-unavailable">Product image unavailable</span>
        )}
        <span className="product-quick" aria-hidden="true">
          <Icon name="arrow" size={17} />
        </span>
      </a>
      <div className="product-details product-card-details">
        {category && <span className="eyebrow product-category">{category}</span>}
        <h3>
          <a
            tabIndex={duplicate ? -1 : undefined}
            href={`#/product/${encodeURIComponent(p.slug)}`}
          >
            {p.name}
          </a>
        </h3>
        {description && (
          <>
            <button
              type="button"
              className="description-toggle"
              tabIndex={duplicate ? -1 : undefined}
              aria-expanded={expanded}
              onClick={() =>
                setExpandedProducts((current) =>
                  expanded
                    ? current.filter((id) => id !== p.id)
                    : [...current, p.id],
                )
              }
            >
              {expanded ? "Hide description" : "View description"}
            </button>
            {expanded && (
              <p className="product-card-description">{description}</p>
            )}
          </>
        )}
        <div className="product-card-price">
          {p.price != null && <span className="product-price">₹{p.price}</span>}
          {p.price != null && p.old != null && p.old > p.price && (
            <>
              <del>₹{p.old}</del>
              <strong>{Math.round(((p.old - p.price) / p.old) * 100)}% OFF</strong>
            </>
          )}
        </div>
        <div className="product-card-actions">
          <button
            tabIndex={duplicate ? -1 : undefined}
            className="add-button"
            onClick={() => handleAdd(p)}
          >
            <Icon name="bag" size={14} />
            Add to cart
          </button>
        </div>
      </div>
      </article>
    )
  }
  return (
    <>
      {!dataLoading && (
            <>
              <div className="announcement-bar" role="note">
                <p>
                  Flat 5% OFF on your first order above ₹500{" "}
                  <span aria-hidden="true">|</span> Use Code:{" "}
                  <strong>WELCOME5</strong>
                </p>
              </div>
              <header className={`nav ${scrolled ? "scrolled" : ""}`}>
                <div className="nav-inner">
                  <button
                    className="icon-button mobile-menu"
                    aria-label={menu ? "Close navigation" : "Open navigation"}
                    aria-expanded={menu}
                    onClick={() => setMenu(!menu)}
                  >
                    <Icon name={menu ? "close" : "menu"} />
                  </button>
                  <a className="logo" href="#/" aria-label="derma aura home">
                    <img
                      src="/derma-aura-nav-logo.png"
                      alt="Derma Aura"
                    />
                  </a>
                  <nav
                    className={menu ? "links open" : "links"}
                    aria-label="Main navigation"
                  >
                    <button onClick={shop}>
                      Shop <span>⌄</span>
                    </button>
                    <button
                      onClick={() => {
                        navigate("concerns")
                      }}
                    >
                      Products <span>⌄</span>
                    </button>
                    <a href="#shop" onClick={() => setMenu(false)}>
                      Our catalogue
                    </a>
                    <button
                      onClick={() => {
                        navigate("about")
                        setMenu(false)
                      }}
                    >
                      Our story
                    </button>
                    <button onClick={() => navigate("orders")}>My orders</button>
                    <button
                      className="mobile-account-link"
                      onClick={() => navigate("sign-in")}
                    >
                      {user ? "Your account" : "Sign in"}
                    </button>
                  </nav>
                  <div className="nav-actions">
                    <button
                      className="icon-button desktop-action"
                      aria-label="Search products"
                      onClick={() => setPanel("search")}
                    >
                      <Icon name="search" />
                    </button>
                    <button
                      className="icon-button desktop-action"
                      aria-label={
                        user
                          ? `Your account, ${user.full_name ?? user.email}`
                          : "Sign in or create an account"
                      }
                      onClick={() => navigate("sign-in")}
                    >
                      <Icon name="user" />
                    </button>
                    <button
                      className="icon-button bag-button"
                      aria-label={`Open bag, ${count} items`}
                      onClick={() => navigate("bag")}
                    >
                      <Icon name="bag" />
                      <span className="cart-count">{count}</span>
                    </button>
                  </div>
                </div>
              </header>
              {route === "about" ? (
                <AboutPage />
              ) : route === "product" ? (
                <ProductDetailPage
                  slug={productSlug}
                  onAddToCart={handleAddVariant}
                />
              ) : route === "concerns" ? (
                <ConcernsPage />
              ) : route === "bag" ? (
                <BagPage
                  count={count}
                  cartId={cartId}
                  user={user}
                  onCheckout={checkout}
                  coupon={coupon}
                  setCoupon={setCoupon}
                  checkoutLoading={checkoutLoading}
                  summary={summary}
                  setQuantity={handleChangeQuantity}
                  removeItem={removeItem}
                />
              ) : route === "orders" ? (
                <OrdersPage userId={user?.id ?? null} />
              ) : route === "sign-in" ? (
                <AuthPage
                  user={user}
                  onComplete={completeSignIn}
                  onCreateAccount={completeSignUp}
                  onSignOut={handleAuthSignOut}
                  passwordRecovery={passwordRecovery}
                  onRequestPasswordReset={requestPasswordReset}
                  onUpdatePassword={updatePassword}
                />
              ) : (
                <main>
                  <PromotionalOfferCarousel
                    catalogueProducts={catalogueProducts}
                    cartLoading={cartLoading}
                    onAddOffer={handleAddOffer}
                  />
                  <section className="shop-section catalogue-section" id="shop">
                    <div className="section-heading section-shell">
                      <div>
                        <span className="eyebrow">THE DERMA AURA COLLECTION</span>
                        <h2>
                          Discover our <em>collection.</em>
                        </h2>
                      </div>
                      <div className="catalogue-actions">
                        <button
                          className="catalogue-scroll-button scroll-left"
                          type="button"
                          aria-label="Scroll products left"
                          onClick={() => scrollCatalogue(-1)}
                        >
                          <Icon name="arrow" size={18} />
                        </button>
                        <button
                          className="catalogue-scroll-button scroll-right"
                          type="button"
                          aria-label="Scroll products right"
                          onClick={() => scrollCatalogue(1)}
                        >
                          <Icon name="arrow" size={18} />
                        </button>
                        <button
                          className="text-link catalogue-browse-desktop"
                          onClick={() => {
                            setQuery("")
                            setPanel("search")
                          }}
                        >
                          Browse all products <Icon name="arrow" size={18} />
                        </button>
                      </div>
                    </div>
                    {productLoadError ? (
                      <p className="catalogue-message" role="alert">
                        We couldn’t load the catalogue. Please try again later.
                      </p>
                    ) : catalogueProducts.length === 0 ? (
                      <p className="catalogue-message" role="status">
                        No products are available right now.
                      </p>
                    ) : (
                      <div
                        className="catalogue-viewport"
                        ref={catalogueRef}
                        role="region"
                        aria-label="Skincare product catalogue"
                        tabIndex={0}
                      >
                        <div className="catalogue-track">
                          {catalogueProducts.map((p) => productCard(p))}
                        </div>
                      </div>
                    )}
                    <button
                      className="text-link catalogue-browse-mobile"
                      type="button"
                      onClick={() => {
                        setQuery("")
                        setPanel("search")
                      }}
                    >
                      Browse all products <Icon name="arrow" size={18} />
                    </button>
                    <div className="marquee-caption">
                      <span className="moving-dot" /> Explore every product in the collection.
                      <span className="swipe-note">Swipe or use arrows to explore</span>
                    </div>
                    <div className="trust-strip">
                      <span>
                        <Icon name="leaf" size={17} /> Kind to your skin
                      </span>
                      <i />
                      <span>
                        <Icon name="shield" size={17} /> Dermatologically tested
                      </span>
                      <i />
                      <span>
                        <Icon name="drop" size={17} /> No unnecessary nasties
                      </span>
                      <i />
                      <span>
                        <span className="india-mark">IN</span> Made for Indian skin
                      </span>
                    </div>
                  </section>
                  <section className="review-section" id="reviews">
                    <div className="section-heading centered">
                      <span className="eyebrow">REAL SKIN. REAL STORIES.</span>
                      <h2>
                        Loved across <em>skin journeys.</em>
                      </h2>
                      <p>Not just a glow. A feeling.</p>
                    </div>
                    <div className="marquee reviews-marquee">
                      <div className="marquee-track review-track">
                        {[false, true].map((duplicate) => (
                          <div
                            className="review-group"
                            key={String(duplicate)}
                            aria-hidden={duplicate || undefined}
                          >
                            {reviews.map((r, i) => (
                              <article className="review-card" key={r.name}>
                                <div className="review-top">
                                  <span className="stars">★★★★★</span>
                                  <span className="review-product">
                                    {
                                      [
                                        "Vitamin C Glow Serum",
                                        "The Daily Essentials",
                                        "Routine Glow Combo",
                                        "Hydra Boost Serum",
                                      ][i]
                                    }
                                  </span>
                                </div>
                                <blockquote>“{r.quote}”</blockquote>
                                <div className="review-person">
                                  <span
                                    className="avatar"
                                    style={{ background: r.color }}
                                  >
                                    {r.initials}
                                  </span>
                                  <div>
                                    <strong>{r.name}</strong>
                                    <span>{r.city}</span>
                                  </div>
                                  <span className="verified">
                                    <Icon name="check" size={12} /> Verified buyer
                                  </span>
                                </div>
                              </article>
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="review-summary">
                      <span className="stars">★★★★★</span>
                      <span>
                        <strong>4.9 out of 5</strong> from our ever-growing derma aura family
                      </span>
                    </div>
                  </section>
                  <section className="newsletter section-shell">
                    <div>
                      <span className="eyebrow">A LITTLE LETTER. A LITTLE LOVE.</span>
                      <h2>
                        Good skin days, <em>in your inbox.</em>
                      </h2>
                      <p>Fresh drops, skin wisdom, and 10% off your first order.</p>
                    </div>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault()
                        try {
                          const { subscribeNewsletter } = await import(
                            "@/services/newsletter"
                          )
                          await subscribeNewsletter(email)
                          setSubscribed(true)
                        } catch (err) {
                          console.error("Newsletter signup failed", err)
                          setSubscribed(true)
                        }
                      }}
                    >
                      <label htmlFor="email" className="sr-only">
                        Email address
                      </label>
                      <div className="newsletter-field">
                        <input
                          id="email"
                          type="email"
                          placeholder="Your email address"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value)
                            setSubscribed(false)
                          }}
                          required
                        />
                        <button type="submit" aria-label="Join the derma aura newsletter">
                          <Icon name={subscribed ? "check" : "arrow"} />
                        </button>
                      </div>
                      <small aria-live="polite">
                        {subscribed
                          ? "Thanks for subscribing. WELCOME5 gives 5% off your first order above ₹500."
                          : "Only the good stuff. Pinky promise."}
                      </small>
                    </form>
                  </section>
                </main>
              )}
              <footer>
                <div className="footer-main section-shell">
                  <div className="footer-brand">
                    <a href="#/" className="logo">
                      derma aura<span>®</span>
                    </a>
                    <p>
                      Thoughtful skincare.
                      <br />
                      Made for your skin. And your everyday.
                    </p>
                    <div className="socials">
                      <a
                        aria-label="Instagram"
                        href="https://www.instagram.com/dermaauraindia?avpt=MXU0c2dtaXcwa3VpbA=="
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Icon name="instagram" size={19} />
                      </a>
                      <button
                        aria-label="Pinterest"
                        onClick={() => setInfo("Our story")}
                      >
                        p
                      </button>
                      <button
                        aria-label="Facebook"
                        onClick={() => setInfo("Our story")}
                      >
                        f
                      </button>
                    </div>
                    <div className="footer-contact">
                      <h3>Contact us</h3>
                      <div className="footer-contact-links">
                        {CONTACT_NUMBERS.map(({ href, label }) => (
                          <a key={href} href={href}>
                            <Icon name="phone" size={13} />
                            <span>{label}</span>
                          </a>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="footer-column">
                    <h3>Shop</h3>
                    {[
                      "All skincare",
                      "Bestsellers",
                      "Routine combos",
                      "New arrivals",
                    ].map((s) => (
                      <button key={s} onClick={shop}>
                        {s}
                      </button>
                    ))}
                  </div>
                  <div className="footer-column">
                    <h3>By concern</h3>
                    {[
                      "Dullness & pigmentation",
                      "Dryness & dehydration",
                      "Acne & blemishes",
                      "Sun protection",
                    ].map((s, i) => (
                      <button
                        key={s}
                        onClick={() => {
                          navigate(
                            `concerns?concern=${["dullness", "dryness", "acne", "sun"][i]}`,
                          )
                        }}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  <div className="footer-column">
                    <h3>Here to help</h3>
                    {["Shipping", "Returns", "FAQ", "Contact"].map((s) => (
                      <button key={s} onClick={() => setInfo(s)}>
                        {s}
                      </button>
                    ))}
                  </div>
                  <div className="footer-column">
                    <h3>The derma aura way</h3>
                    {["Our story", "Our ingredients", "Our community"].map((s, i) => (
                      <button
                        key={s}
                        onClick={() => {
                          if (i === 0) {
                            navigate("about")
                          } else if (i === 1) {
                            const sunscreen = catalogueProducts.find(
                              (product) =>
                                product.name.trim().toLowerCase() ===
                                  "aura shield sunscreen" ||
                                product.name.trim().toLowerCase() ===
                                  "aura shield",
                            )
                            if (sunscreen) {
                              window.location.hash = `/product/${encodeURIComponent(sunscreen.slug)}`
                            } else {
                              setNotice(
                                "Sunscreen product details are currently unavailable.",
                              )
                            }
                          } else if (route === "home") {
                            document
                              .getElementById("reviews")
                              ?.scrollIntoView({ behavior: "smooth" })
                          } else {
                            window.location.hash = "reviews"
                          }
                        }}
                      >
                        {s}
                      </button>
                    ))}
                    <span className="made-india">Thoughtfully made in India.</span>
                  </div>
                </div>
                <div className="footer-bottom section-shell">
                  <span>
                    © {new Date().getFullYear()} derma aura skincare. A little care goes a
                    long way.
                  </span>
                  <div>
                    <button onClick={() => setInfo("Privacy & terms")}>Privacy</button>
                    <button onClick={() => setInfo("Privacy & terms")}>Terms</button>
                  </div>
                  <div className="payments">
                    <span>UPI</span>
                    <span>VISA</span>
                    <span className="mastercard">
                      <i />
                      <i />
                    </span>
                    <span>COD</span>
                    <Icon name="shield" size={15} />
                  </div>
                </div>
              </footer>
              <button
                className="whatsapp"
                aria-label="Open skincare help"
                onClick={() => setInfo("Need a little skin guidance?")}
              >
                <Icon name="chat" size={25} />
              </button>
              {(panel || info) && (
                <div
                  className="modal-overlay"
                  onClick={() => {
                    setPanel(null)
                    setInfo(null)
                  }}
                >
                  <section
                    ref={dialogRef}
                    className="dialog"
                    role="dialog"
                    aria-modal="true"
                    aria-label={info || "Find your skincare"}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      className="icon-button dialog-close"
                      aria-label="Close dialog"
                      onClick={() => {
                        setPanel(null)
                        setInfo(null)
                      }}
                    >
                      <Icon name="close" />
                    </button>
                    {info ? (
                      <>
                        <span className="eyebrow">THE DERMA AURA WAY</span>
                        {info === "Our story" && (
                          <div className="story-intro">
                            <h1>Beauty Beneath the Surface.</h1>
                            <p>Thoughtful skincare for your everyday.</p>
                          </div>
                        )}
                        <h2>{info}</h2>
                        {info === "Contact" ? (
                          <div className="info-text contact-details">
                            <p>Call us</p>
                            {CONTACT_NUMBERS.map(({ href, label }) => (
                              <a key={href} href={href}>
                                <Icon name="phone" size={14} />
                                {label}
                              </a>
                            ))}
                            <p>Email</p>
                            <a href="mailto:Info@dermaaura.health">Info@dermaaura.health</a>
                            <a
                              href="https://www.instagram.com/dermaauraindia?avpt=MXU0c2dtaXcwa3VpbA=="
                              target="_blank"
                              rel="noreferrer"
                            >
                              Instagram <Icon name="arrow" size={14} />
                            </a>
                          </div>
                        ) : (
                          <p className="info-text">
                            {infoCopy[info] ||
                              (info === "Privacy & terms"
                                ? "This is a demonstration storefront. No payment or personal account data is collected. Newsletter entries are sent to Supabase and stored in the newsletter_subscribers table."
                                : "Let’s keep it simple: cleanse gently, treat thoughtfully, moisturise daily, and always wear SPF. New to actives? Start with our Vitamin C serum two or three mornings a week and patch test first.")}
                          </p>
                        )}
                        <Button
                          onClick={() => {
                            setInfo(null)
                            shop()
                          }}
                        >
                          Find your essentials
                        </Button>
                        {info === "Our story" && (
                          <div className="story-contact">
                            <h3>Contact us</h3>
                            <p>Have a question? We'd love to hear from you.</p>
                            <div className="story-contact-links">
                              {CONTACT_NUMBERS.map(({ href, label }) => (
                                <a key={href} href={href}>
                                  <Icon name="phone" size={14} />
                                  <span>{label}</span>
                                </a>
                              ))}
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <span className="eyebrow">LET’S FIND YOUR EVERYDAY</span>
                        <h2>A little care, just for you.</h2>
                        <div className="search-field">
                          <Icon name="search" />
                          <input
                            ref={searchRef}
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder="Try serum, hydration, sunscreen…"
                          />
                        </div>
                        <div className="search-tags">
                          {["All", "Serum", "Cleanser", "Sunscreen", "Moisturiser"].map(
                            (tag) => (
                              <button
                                className={
                                  query === tag || (!query && tag === "All")
                                    ? "selected"
                                    : ""
                                }
                                key={tag}
                                onClick={() => setQuery(tag === "All" ? "" : tag)}
                              >
                                {tag}
                              </button>
                            ),
                          )}
                        </div>
                        <div className="search-results">
                          {products
                            .filter((p) =>
                              `${p.name} ${p.type}`
                                .toLowerCase()
                                .includes(query.toLowerCase()),
                            )
                            .map((p) => (
                              <div className="search-result" key={p.id}>
                                <div className={`search-thumb art-${p.color}`}>
                                  {p.prescriptionOnly && (
                                    <span className="prescription-ribbon">
                                      Prescription only
                                    </span>
                                  )}
                                  {p.imageUrl ? (
                                    <img src={p.imageUrl} alt="" />
                                  ) : (
                                    <span className="product-image-unavailable">
                                      Product image unavailable
                                    </span>
                                  )}
                                </div>
                                <div>
                                  <h3>{p.name}</h3>
                                  {p.price != null && <span>₹{p.price}</span>}
                                </div>
                                <button className="add-button" onClick={() => handleAdd(p)}>
                                  <Icon name="plus" size={14} /> Add
                                </button>
                              </div>
                            ))}
                          {!products.some((p) =>
                            `${p.name} ${p.type}`
                              .toLowerCase()
                              .includes(query.toLowerCase()),
                          ) && (
                            <p className="no-results">
                              No matches just yet. Try “serum” or explore all
                              essentials.
                            </p>
                          )}
                        </div>
                      </>
                    )}
                  </section>
                </div>
              )}
            </>
          )}
      {notice && (
        <div className="toast" role="status">
          <Icon name="check" size={18} />
          {notice}
        </div>
      )}
        </>
  )
}
